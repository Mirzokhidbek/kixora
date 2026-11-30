import { Types } from "mongoose";
import { z } from "zod";
import MemberModel from "../models/Member.model";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { savedAddressSchema } from "../libs/validation";

export const MAX_SAVED_ADDRESSES = 10;

type AddressInput = z.infer<typeof savedAddressSchema>;
export interface SavedAddress extends Omit<AddressInput, "isDefault"> {
  _id: Types.ObjectId;
  isDefault: boolean;
}

/**
 * Customer address book (stored on the member). There is always exactly one default
 * while the book is not empty: the first address becomes it, and removing the default
 * promotes the oldest remaining one.
 */
class AddressBookService {
  private readonly memberModel = MemberModel;

  public async list(memberId: string): Promise<SavedAddress[]> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId), { memberAddresses: 1 })
      .lean<{ memberAddresses?: SavedAddress[] }>()
      .exec();
    if (!member) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return member.memberAddresses || [];
  }

  public async add(memberId: string, input: AddressInput): Promise<SavedAddress[]> {
    const current = await this.list(memberId);
    if (current.length >= MAX_SAVED_ADDRESSES) {
      throw new Errors(HTTPCode.BAD_REQUEST, `You can save up to ${MAX_SAVED_ADDRESSES} addresses.`);
    }
    const _id = new Types.ObjectId();
    const makeDefault = current.length === 0 || Boolean(input.isDefault);
    // Count guard: two parallel adds can't push the book past the limit
    const res = await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId), [`memberAddresses.${MAX_SAVED_ADDRESSES - 1}`]: { $exists: false } },
        { $push: { memberAddresses: { ...input, _id, isDefault: false } } }
      )
      .exec();
    if (res.matchedCount !== 1) throw new Errors(HTTPCode.BAD_REQUEST, `You can save up to ${MAX_SAVED_ADDRESSES} addresses.`);
    return makeDefault ? this.setDefault(memberId, String(_id)) : this.list(memberId);
  }

  public async update(memberId: string, addressId: string, input: AddressInput): Promise<SavedAddress[]> {
    const { isDefault, ...fields } = input;
    const set = Object.fromEntries(Object.entries(fields).map(([k, v]) => [`memberAddresses.$.${k}`, v]));
    const res = await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId), "memberAddresses._id": shapeIntoMongooseObjectId(addressId) },
        { $set: set }
      )
      .exec();
    if (res.matchedCount !== 1) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return isDefault ? this.setDefault(memberId, addressId) : this.list(memberId);
  }

  public async remove(memberId: string, addressId: string): Promise<SavedAddress[]> {
    // Match on the address too: the member's timestamps make modifiedCount 1 on every update
    const res = await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId), "memberAddresses._id": shapeIntoMongooseObjectId(addressId) },
        { $pull: { memberAddresses: { _id: shapeIntoMongooseObjectId(addressId) } } }
      )
      .exec();
    if (res.matchedCount !== 1) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    const rest = await this.list(memberId);
    if (rest.length && !rest.some((a) => a.isDefault)) return this.setDefault(memberId, String(rest[0]._id));
    return rest;
  }

  public async setDefault(memberId: string, addressId: string): Promise<SavedAddress[]> {
    const res = await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId), "memberAddresses._id": shapeIntoMongooseObjectId(addressId) },
        { $set: { "memberAddresses.$[].isDefault": false } }
      )
      .exec();
    if (res.matchedCount !== 1) throw new Errors(HTTPCode.NOT_FOUND, Message.NO_DATA_FOUND);
    await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId), "memberAddresses._id": shapeIntoMongooseObjectId(addressId) },
        { $set: { "memberAddresses.$.isDefault": true } }
      )
      .exec();
    return this.list(memberId);
  }
}

export const addressBookService = new AddressBookService();
export default AddressBookService;
