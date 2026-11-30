import { Types } from "mongoose";
import { z } from "zod";
import CouponModel from "../models/Coupon.model";
import CouponRedemptionModel from "../models/CouponRedemption.model";
import { CouponRedemptionStatus } from "../libs/enums/coupon.enum";
import { CouponLine, CouponTerms, evaluateCoupon, normalizeCouponCode } from "../libs/couponRules";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { logger } from "../libs/logger";
import { isDuplicateKeyError } from "../libs/mongo";
import { couponCreateSchema } from "../libs/validation";

type CouponCreate = z.infer<typeof couponCreateSchema>;
export type CouponDoc = CouponTerms & { _id: Types.ObjectId; description?: string; createdAt?: Date };

/**
 * Promo codes: admin management, checking a code for a bag, and reserving/releasing uses.
 * Global usage limits are enforced atomically (a conditional $inc), so the last use of a
 * code can only be taken once even when orders arrive at the same moment.
 */
class CouponService {
  private readonly couponModel = CouponModel;
  private readonly redemptionModel = CouponRedemptionModel;

  // ---------- Admin ----------
  public async list(): Promise<(CouponDoc & { discountGiven: number })[]> {
    const [coupons, totals] = await Promise.all([
      this.couponModel.find().sort({ createdAt: -1 }).lean<CouponDoc[]>().exec(),
      this.redemptionModel
        .aggregate<{ _id: Types.ObjectId; discount: number }>([
          { $match: { status: CouponRedemptionStatus.ACTIVE } },
          { $group: { _id: "$couponId", discount: { $sum: "$discount" } } },
        ])
        .exec(),
    ]);
    const byId = new Map(totals.map((t) => [String(t._id), t.discount]));
    return coupons.map((c) => ({ ...c, discountGiven: Math.round((byId.get(String(c._id)) || 0) * 100) / 100 }));
  }

  public async create(input: CouponCreate): Promise<CouponDoc> {
    try {
      const created = await this.couponModel.create(input);
      return created.toObject() as unknown as CouponDoc;
    } catch (err: unknown) {
      if (isDuplicateKeyError(err)) throw new Errors(HTTPCode.BAD_REQUEST, `Promo code ${input.code} already exists.`);
      throw err;
    }
  }

  public async setActive(id: string, isActive: boolean): Promise<CouponDoc> {
    const updated = await this.couponModel
      .findByIdAndUpdate(shapeIntoMongooseObjectId(id), { $set: { isActive } }, { new: true })
      .lean<CouponDoc>()
      .exec();
    if (!updated) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return updated;
  }

  // ---------- Checkout ----------
  /** Finds the code and checks it for this member's bag; throws a 400 with the reason if it can't be used */
  public async check(codeRaw: string, memberId: string, lines: CouponLine[]) {
    const code = normalizeCouponCode(codeRaw);
    const coupon = await this.couponModel.findOne({ code }).lean<CouponDoc>().exec();
    if (!coupon) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_COUPON);
    const memberUses = await this.redemptionModel
      .countDocuments({ couponId: coupon._id, memberId: shapeIntoMongooseObjectId(memberId), status: CouponRedemptionStatus.ACTIVE })
      .exec();
    const result = evaluateCoupon(coupon, lines, memberUses);
    if (!result.ok) throw new Errors(HTTPCode.BAD_REQUEST, result.reason);
    return { coupon, ...result };
  }

  /** Takes one use of the code if it is active, within its date window, and under its global limit (atomic) */
  public async reserveUse(couponId: Types.ObjectId): Promise<boolean> {
    const now = new Date();
    const res = await this.couponModel
      .updateOne(
        {
          _id: couponId,
          isActive: true,
          $and: [
            { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
            { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
            { $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }] },
          ],
        },
        { $inc: { usedCount: 1 } }
      )
      .exec();
    return res.modifiedCount === 1;
  }

  /** Undoes reserveUse (order creation failed afterwards) */
  public async unreserveUse(couponId: Types.ObjectId): Promise<void> {
    await this.couponModel.updateOne({ _id: couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }).exec();
  }

  /** Records redemption and enforces perMemberLimit atomically after insert to block concurrent TOCTOU races */
  public async recordRedemption(
    couponId: Types.ObjectId,
    memberId: Types.ObjectId,
    orderId: unknown,
    discount: number,
    perMemberLimit?: number | null
  ) {
    const inserted = await this.redemptionModel.create({ couponId, memberId, orderId, discount });
    if (perMemberLimit != null) {
      const activeUses = await this.redemptionModel
        .countDocuments({ couponId, memberId, status: CouponRedemptionStatus.ACTIVE })
        .exec();
      if (activeUses > perMemberLimit) {
        await this.redemptionModel.deleteOne({ _id: inserted._id }).exec().catch(() => undefined);
        throw new Errors(HTTPCode.BAD_REQUEST, "You have already used this promo code the maximum number of times.");
      }
    }
  }

  /**
   * A cancelled order gives its promo use back (to the code's limit and the customer's).
   * Runs at most once per order: only an ACTIVE redemption is released.
   */
  public async releaseForOrder(orderId: Types.ObjectId): Promise<void> {
    try {
      const redemption = await this.redemptionModel
        .findOneAndUpdate(
          { orderId, status: CouponRedemptionStatus.ACTIVE },
          { $set: { status: CouponRedemptionStatus.RELEASED } },
          { new: true }
        )
        .lean<{ couponId: Types.ObjectId }>()
        .exec();
      if (redemption) await this.unreserveUse(redemption.couponId);
    } catch (err) {
      logger.error("Failed to release promo code use", { orderId: String(orderId), err });
    }
  }
}

export const couponService = new CouponService();
export default CouponService;
