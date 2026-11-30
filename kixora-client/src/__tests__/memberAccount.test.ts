import { describe, expect, it, vi, beforeEach } from "vitest";
import MemberService from "../app/services/MemberService";
import { httpClient } from "../lib/api/httpClient";
import { MemberStatus, MemberType, ProductCollection } from "../lib/enums/common.enum";

const SAMPLE_MEMBER = {
  _id: "64b000000000000000000001",
  memberType: MemberType.USER,
  memberStatus: MemberStatus.ACTIVE,
  memberNick: "kix_member",
  memberEmail: "member@kixora.test",
  memberPoints: 150,
  memberPreferredSize: 42,
  memberPreferredCollections: [ProductCollection.SNEAKERS],
  memberPreferredColors: ["Black"],
  hasPassword: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("MemberService contract & route alignment", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("patchMe sends JSON PATCH /member/me with footwear preferences", async () => {
    const patchSpy = vi
      .spyOn(httpClient, "patch")
      .mockResolvedValue({ data: SAMPLE_MEMBER } as any);

    const svc = new MemberService();
    const res = await svc.patchMe({
      memberPreferredSize: 42,
      memberPreferredCollections: [ProductCollection.SNEAKERS],
      memberPreferredColors: ["Black"],
    });

    expect(patchSpy).toHaveBeenCalledWith("/member/me", {
      memberPreferredSize: 42,
      memberPreferredCollections: [ProductCollection.SNEAKERS],
      memberPreferredColors: ["Black"],
    });
    expect(res.memberPreferredSize).toBe(42);
  });

  it("updateMember routes plain fields to PATCH /member/me and File uploads to multipart POST /member/update", async () => {
    const patchSpy = vi
      .spyOn(httpClient, "patch")
      .mockResolvedValue({ data: SAMPLE_MEMBER } as any);
    const postSpy = vi
      .spyOn(httpClient, "post")
      .mockResolvedValue({ data: SAMPLE_MEMBER } as any);

    const svc = new MemberService();
    await svc.updateMember({ memberNick: "updated_nick" });
    expect(patchSpy).toHaveBeenCalledWith("/member/me", { memberNick: "updated_nick" });

    const file = new File(["avatar"], "avatar.png", { type: "image/png" });
    await svc.updateMember({ memberImage: file, memberPreferredSize: 43 });
    expect(postSpy).toHaveBeenCalledWith(
      "/member/update",
      expect.any(FormData),
      { headers: { "Content-Type": "multipart/form-data" } }
    );
  });

  it("googleLogin, forgotPassword, resetPassword, and changePassword match Express payloads", async () => {
    const postSpy = vi
      .spyOn(httpClient, "post")
      .mockResolvedValue({ data: { member: SAMPLE_MEMBER } } as any);

    const svc = new MemberService();
    await svc.googleLogin("google_credential_token_xyz");
    expect(postSpy).toHaveBeenCalledWith("/member/google-login", {
      credential: "google_credential_token_xyz",
    });

    await svc.forgotPassword("member@kixora.test");
    expect(postSpy).toHaveBeenCalledWith("/member/password/forgot", {
      memberEmail: "member@kixora.test",
    });

    await svc.resetPassword("reset_tok_123", "NewPass99!");
    expect(postSpy).toHaveBeenCalledWith("/member/password/reset", {
      token: "reset_tok_123",
      memberPassword: "NewPass99!",
    });

    const changedMember = await svc.changePassword({
      currentPassword: "OldPass1",
      newPassword: "NewStrongPass2",
    });
    expect(postSpy).toHaveBeenCalledWith("/member/password/change", {
      currentPassword: "OldPass1",
      newPassword: "NewStrongPass2",
    });
    expect(changedMember.hasPassword).toBe(true);
  });
});
