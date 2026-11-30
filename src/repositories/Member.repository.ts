import MemberModel from "../models/Member.model";
import { Member, SessionMember } from "../libs/types/member";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import { shapeIntoMongooseObjectId } from "../libs/config";

export class MemberRepository {
  private readonly model = MemberModel;

  /**
   * Lightweight query for auth middleware session/JWT validation.
   */
  public async findAuthStateById(
    id: string
  ): Promise<{ memberStatus: string; passwordChangedAt?: Date } | null> {
    return this.model
      .findById(shapeIntoMongooseObjectId(id))
      .select("memberStatus passwordChangedAt")
      .lean<{ memberStatus: string; passwordChangedAt?: Date }>()
      .exec();
  }

  public async findById(id: string): Promise<Member | null> {
    return this.model
      .findById(shapeIntoMongooseObjectId(id))
      .lean<Member>()
      .exec();
  }

  public async findActiveById(id: string): Promise<Member | null> {
    return this.model
      .findOne({ _id: shapeIntoMongooseObjectId(id), memberStatus: MemberStatus.ACTIVE })
      .lean<Member>()
      .exec();
  }

  /** Internal auth/security lookup selecting password hash (must always be sanitized before returning) */
  public async findActiveWithPasswordById(id: string): Promise<Member | null> {
    return this.model
      .findOne({ _id: shapeIntoMongooseObjectId(id), memberStatus: MemberStatus.ACTIVE })
      .select("+memberPassword")
      .lean<Member>()
      .exec();
  }

  public async updatePasswordById(
    id: string,
    memberPasswordHash: string,
    passwordChangedAt: Date
  ): Promise<Member | null> {
    return this.model
      .findOneAndUpdate(
        { _id: shapeIntoMongooseObjectId(id), memberStatus: MemberStatus.ACTIVE },
        {
          $set: {
            memberPassword: memberPasswordHash,
            hasPassword: true,
            passwordChangedAt,
          },
        },
        { new: true }
      )
      .lean<Member>()
      .exec();
  }

  public async findByNick(nick: string): Promise<Member | null> {
    return this.model
      .findOne({ memberNick: nick })
      .lean<Member>()
      .exec();
  }

  public async findByEmail(email: string): Promise<Member | null> {
    return this.model
      .findOne({ memberEmail: email })
      .lean<Member>()
      .exec();
  }

  public async findRestaurant(): Promise<Member | null> {
    return this.model
      .findOne({ memberType: MemberType.RESTAURANT, memberStatus: MemberStatus.ACTIVE })
      .lean<Member>()
      .exec();
  }

  public async findTopUsers(limit = 4): Promise<Member[]> {
    return this.model
      .find({ memberStatus: MemberStatus.ACTIVE, memberType: MemberType.USER })
      .sort({ memberPoints: -1 })
      .limit(limit)
      .lean<Member[]>()
      .exec();
  }

  public async exists(filter: Record<string, any>): Promise<boolean> {
    const res = await this.model.exists(filter);
    return Boolean(res);
  }

  public async create(data: Partial<Member>): Promise<Member> {
    return (await this.model.create(data)).toObject() as unknown as Member;
  }

  public async updateOne(
    filter: Record<string, any>,
    update: Record<string, any>
  ): Promise<Member | null> {
    return this.model
      .findOneAndUpdate(filter, update, { new: true })
      .lean<Member>()
      .exec();
  }

  public async countUsers(): Promise<number> {
    return this.model.countDocuments({ memberType: MemberType.USER });
  }
}

export default new MemberRepository();
