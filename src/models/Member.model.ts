import mongoose, { Schema } from "mongoose";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import { ProductCollection } from "../libs/enums/product.enum";

const memberSchema = new Schema(
  {
    memberType: {
      type: String,
      enum: Object.values(MemberType),
      default: MemberType.USER,
    },
    memberStatus: {
      type: String,
      enum: Object.values(MemberStatus),
      default: MemberStatus.ACTIVE,
    },
    memberNick: {
      type: String,
      required: true,
      // one account per nickname (admin login and the store profile look members up by nick)
      index: { unique: true },
    },
    memberPhone: {
      type: String,
      required: false,
    },
    memberPassword: {
      type: String,
      select: false,
      required: false,
    },
    googleId: {
      type: String,
      index: { unique: true, sparse: true },
    },
    memberEmail: {
      type: String,
      index: { unique: true, sparse: true },
    },
    memberAddress: {
      type: String,
    },
    /** Saved delivery addresses (address book, max 10); one may be the default */
    memberAddresses: {
      type: [
        {
          label: { type: String, default: "" },
          recipient: { type: String, required: true },
          phone: { type: String, required: true },
          city: { type: String, required: true },
          address: { type: String, required: true },
          postalCode: { type: String, default: "" },
          isDefault: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    memberDesc: {
      type: String,
    },
    memberImage: {
      type: String,
    },
    memberPreferredSize: {
      type: Number,
      required: false,
    },
    memberPreferredCollections: {
      type: [String],
      enum: Object.values(ProductCollection),
      default: undefined,
    },
    memberPreferredColors: {
      type: [String],
      default: undefined,
    },
    /** Explicitly tracks whether the member has a user-chosen local password (false for Google-only accounts) */
    hasPassword: {
      type: Boolean,
      default: undefined,
    },
    /** Admin two-factor auth: TOTP secret, encrypted (libs/crypto.ts), never selected by default */
    adminTotpSecret: {
      type: String,
      select: false,
    },
    adminTotpEnabled: {
      type: Boolean,
      default: undefined,
    },
    /** Tokens issued before this moment are rejected (set on password reset) */
    passwordChangedAt: {
      type: Date,
    },
    memberPoints: {
      type: Number,
      default: 50,
    },
  },
  { timestamps: true }
);

/** High-Performance MongoDB Database Indexes **/
memberSchema.index({ memberType: 1, memberStatus: 1 });
memberSchema.index({ memberPoints: -1 });
memberSchema.index({ createdAt: -1 });

export default mongoose.model("Member", memberSchema);
