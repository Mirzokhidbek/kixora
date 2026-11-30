/**
 * ============================================================================
 * MemberService.ts - Client API Service for User & Restaurant Authentication
 * ============================================================================
 * Handles Member Signup, Login, Google OAuth, Profile Updates, and Session
 * verification. Auth uses the httpOnly cookie set by the server (never localStorage).
 */

import { httpClient } from "../../lib/api/httpClient";
import type {
  ChangePasswordInput,
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
} from "../../lib/types/member";

function unwrapAuthMember(data: Member | { member?: Member }): Member {
  if (data && typeof data === "object" && "member" in data && data.member) {
    return data.member;
  }
  return data as Member;
}

export class MemberService {
  /**
   * Fetch current authenticated member's complete details.
   */
  public async getMemberDetail(): Promise<Member> {
    const result = await httpClient.get<Member>("/member/detail");
    return result.data;
  }

  public async updateMember(input: MemberUpdateInput): Promise<Member> {
    if (input.memberImage instanceof File) {
      const formData = new FormData();
      if (input.memberNick !== undefined) formData.append("memberNick", input.memberNick);
      if (input.memberPhone !== undefined) formData.append("memberPhone", input.memberPhone);
      if (input.memberAddress !== undefined) formData.append("memberAddress", input.memberAddress);
      if (input.memberDesc !== undefined) formData.append("memberDesc", input.memberDesc);
      if (input.memberPreferredSize !== undefined) {
        formData.append(
          "memberPreferredSize",
          input.memberPreferredSize === null ? "" : String(input.memberPreferredSize)
        );
      }
      if (input.memberPreferredCollections !== undefined) {
        formData.append(
          "memberPreferredCollections",
          JSON.stringify(input.memberPreferredCollections)
        );
      }
      if (input.memberPreferredColors !== undefined) {
        formData.append("memberPreferredColors", JSON.stringify(input.memberPreferredColors));
      }
      formData.append("memberImage", input.memberImage);

      const result = await httpClient.post<Member>("/member/update", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return result.data;
    }

    const result = await httpClient.patch<Member>("/member/me", input);
    return result.data;
  }

  public async patchMe(input: Omit<MemberUpdateInput, "memberImage">): Promise<Member> {
    const result = await httpClient.patch<Member>("/member/me", input);
    return result.data;
  }

  public async changePassword(input: ChangePasswordInput): Promise<Member> {
    const result = await httpClient.post<{ member: Member; changed?: boolean } | Member>(
      "/member/password/change",
      input
    );
    return unwrapAuthMember(result.data);
  }

  public async signup(input: MemberInput): Promise<Member> {
    try {
      const result = await httpClient.post<Member | { member: Member }>("/member/signup", input);
      return unwrapAuthMember(result.data);
    } catch (err) {
      console.log("Error, signup:", err);
      throw err;
    }
  }

  public async login(input: LoginInput): Promise<Member> {
    try {
      const result = await httpClient.post<Member | { member: Member }>("/member/login", input);
      return unwrapAuthMember(result.data);
    } catch (err) {
      console.log("Error, login:", err);
      throw err;
    }
  }

  public async googleLogin(credential: string): Promise<Member> {
    try {
      const result = await httpClient.post<Member | { member: Member }>("/member/google-login", {
        credential,
      });
      return unwrapAuthMember(result.data);
    } catch (err) {
      console.log("Error, googleLogin:", err);
      throw err;
    }
  }

  public async logout(): Promise<void> {
    try {
      await httpClient.post("/member/logout", {});
    } catch (err) {
      console.log("Error, logout:", err);
      throw err;
    }
  }

  public async forgotPassword(memberEmail: string): Promise<void> {
    await httpClient.post("/member/password/forgot", { memberEmail });
  }

  public async resetPassword(token: string, memberPassword: string): Promise<void> {
    await httpClient.post("/member/password/reset", { token, memberPassword });
  }
}

export const memberService = new MemberService();
export default MemberService;
