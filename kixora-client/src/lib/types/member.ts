import { MemberStatus, MemberType, ProductCollection } from "../enums/common.enum";

export interface Member {
  _id: string;
  memberType: MemberType;
  memberStatus: MemberStatus;
  memberNick: string;
  memberEmail?: string;
  memberPhone?: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
  memberPreferredSize?: number;
  memberPreferredCollections?: ProductCollection[];
  memberPreferredColors?: string[];
  hasPassword?: boolean;
  memberPoints: number;
  googleId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemberUpdateInput {
  memberNick?: string;
  memberPhone?: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: File | string;
  memberPreferredSize?: number | null;
  memberPreferredCollections?: ProductCollection[];
  memberPreferredColors?: string[];
}

export interface ChangePasswordInput {
  currentPassword?: string;
  newPassword: string;
}

export interface MemberInput {
  memberType?: MemberType;
  memberStatus?: MemberStatus;
  memberNick: string;
  memberEmail?: string;
  memberPhone?: string;
  memberPassword: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
}

export interface LoginInput {
  memberEmail?: string;
  memberNick?: string;
  memberPassword: string;
}
