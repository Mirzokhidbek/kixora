import { test, mock } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import memberRouter from "../src/routes/member.routes";
import memberController from "../src/controllers/member.controller";
import MemberService from "../src/services/Member.service";
import memberRepository from "../src/repositories/Member.repository";
import { cache } from "../src/libs/cache";
import { normalizeMemberImagePath } from "../src/libs/uploader";
import { MemberStatus, MemberType } from "../src/libs/enums/member.enum";
import { ProductCollection } from "../src/libs/enums/product.enum";
import { changePasswordSchema, memberUpdateSchema, parse } from "../src/libs/validation";
import Errors from "../src/libs/Errors";

test("memberUpdateSchema parses JSON and multipart footwear preferences cleanly", () => {
  const fromJson = parse(memberUpdateSchema, {
    memberNick: "  Amir_K  ",
    memberPreferredSize: 42,
    memberPreferredCollections: [ProductCollection.SNEAKERS, ProductCollection.BOOTS, ProductCollection.SNEAKERS],
    memberPreferredColors: ["Black", "Cream", "black"],
  });
  assert.equal(fromJson.memberNick, "Amir_K");
  assert.equal(fromJson.memberPreferredSize, 42);
  assert.deepEqual(fromJson.memberPreferredCollections, [ProductCollection.SNEAKERS, ProductCollection.BOOTS]);
  assert.deepEqual(fromJson.memberPreferredColors, ["Black", "Cream"]);

  // Multipart stringified arrays & CSV + clearing size via empty string
  const fromMultipart = parse(memberUpdateSchema, {
    memberPreferredSize: "",
    memberPreferredCollections: '["RUNNING","LIMITED_DROP"]',
    memberPreferredColors: "White, Navy, Slate",
  });
  assert.equal(fromMultipart.memberPreferredSize, null);
  assert.deepEqual(fromMultipart.memberPreferredCollections, [ProductCollection.RUNNING, ProductCollection.LIMITED_DROP]);
  assert.deepEqual(fromMultipart.memberPreferredColors, ["White", "Navy", "Slate"]);

  // Rejects out-of-range EU size & > 6 colors
  assert.throws(() => parse(memberUpdateSchema, { memberPreferredSize: 37 }), Errors);
  assert.throws(() => parse(memberUpdateSchema, { memberPreferredSize: 46 }), Errors);
  assert.throws(
    () =>
      parse(memberUpdateSchema, {
        memberPreferredColors: ["C1", "C2", "C3", "C4", "C5", "C6", "C7"],
      }),
    Errors
  );
});

test("changePasswordSchema enforces >= 8 chars with letter and digit", () => {
  const valid = parse(changePasswordSchema, {
    currentPassword: "OldPassword1",
    newPassword: "NewStrongPass2",
  });
  assert.equal(valid.newPassword, "NewStrongPass2");

  // Allows optional currentPassword for Google-only accounts setting first password
  const googleFirstSet = parse(changePasswordSchema, { newPassword: "FirstLocalPass9" });
  assert.equal(googleFirstSet.currentPassword, undefined);

  assert.throws(() => parse(changePasswordSchema, { newPassword: "short1" }), Errors);
  assert.throws(() => parse(changePasswordSchema, { newPassword: "allletterspass" }), Errors);
  assert.throws(() => parse(changePasswordSchema, { newPassword: "123456789" }), Errors);
});

test("normalizeMemberImagePath preserves Google https URLs and cleans local upload paths", () => {
  assert.equal(normalizeMemberImagePath(""), "");
  assert.equal(
    normalizeMemberImagePath("https://lh3.googleusercontent.com/a/photo=s96-c"),
    "https://lh3.googleusercontent.com/a/photo=s96-c"
  );
  assert.equal(
    normalizeMemberImagePath("public\\uploads\\members\\avatar_1.webp"),
    "/uploads/members/avatar_1.webp"
  );
  assert.equal(normalizeMemberImagePath("/uploads//members/avatar_2.png"), "/uploads/members/avatar_2.png");
});

test("memberRoutes registers PATCH /member/me and POST /member/password/change", () => {
  const routes = (memberRouter as any).stack
    .filter((l: any) => l.route)
    .map((l: any) => ({
      path: l.route.path,
      methods: Object.keys(l.route.methods),
    }));

  assert.ok(routes.some((r: any) => r.path === "/member/me" && r.methods.includes("patch")));
  assert.ok(routes.some((r: any) => r.path === "/member/update" && r.methods.includes("post")));
  assert.ok(routes.some((r: any) => r.path === "/member/password/change" && r.methods.includes("post")));
  assert.equal(typeof memberController.changePassword, "function");
});

test("MemberService.getMemberDetail and changePassword sanitize password hash & compute hasPassword", async (t) => {
  const svc = new MemberService();
  const sampleId = "64b000000000000000000099";
  const initialHash = await bcrypt.hash("InitialPass1", 4);

  let currentDoc: any = {
    _id: sampleId,
    memberType: MemberType.USER,
    memberStatus: MemberStatus.ACTIVE,
    memberNick: "tester_nick",
    memberEmail: "tester@kixora.test",
    memberPhone: "+998901112233",
    memberPassword: initialHash,
    adminTotpSecret: "should-never-leak",
    memberImage: "public\\uploads\\members\\pic.jpg",
    memberPoints: 120,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const findMock = t.mock.method(memberRepository, "findActiveWithPasswordById", async () => ({
    ...currentDoc,
  }));
  const updatePwdMock = t.mock.method(
    memberRepository,
    "updatePasswordById",
    async (_id: string, hash: string, pwdAt: Date) => {
      currentDoc = { ...currentDoc, memberPassword: hash, hasPassword: true, passwordChangedAt: pwdAt };
      return { ...currentDoc };
    }
  );
  const cacheDelMock = t.mock.method(cache, "del", async () => undefined as any);

  const detail = await svc.getMemberDetail({
    _id: sampleId,
    memberType: MemberType.USER,
    memberNick: "tester_nick",
  });
  assert.equal(detail.hasPassword, true);
  assert.equal("memberPassword" in detail, false);
  assert.equal("adminTotpSecret" in detail, false);
  assert.equal(detail.memberImage, "/uploads/members/pic.jpg");

  // Rejects wrong current password
  await assert.rejects(
    () =>
      svc.changePassword(
        { _id: sampleId, memberType: MemberType.USER, memberNick: "tester_nick" },
        { currentPassword: "WrongPassword1", newPassword: "NewPassword2" }
      ),
    (err: Errors) => err.code === 401
  );

  // Rejects identical password
  await assert.rejects(
    () =>
      svc.changePassword(
        { _id: sampleId, memberType: MemberType.USER, memberNick: "tester_nick" },
        { currentPassword: "InitialPass1", newPassword: "InitialPass1" }
      ),
    (err: Errors) => err.code === 400
  );

  // Updates valid password and clears member status cache
  const updated = await svc.changePassword(
    { _id: sampleId, memberType: MemberType.USER, memberNick: "tester_nick" },
    { currentPassword: "InitialPass1", newPassword: "UpdatedPass9" }
  );
  assert.equal(updated.hasPassword, true);
  assert.equal("memberPassword" in updated, false);
  assert.ok(await bcrypt.compare("UpdatedPass9", currentDoc.memberPassword));
  assert.equal(cacheDelMock.mock.callCount(), 1);

  // Google-only user (hasPassword: false) can set initial password without currentPassword
  currentDoc = {
    ...currentDoc,
    googleId: "google_uid_123",
    hasPassword: false,
  };
  const googleDetail = await svc.getMemberDetail({
    _id: sampleId,
    memberType: MemberType.USER,
    memberNick: "tester_nick",
  });
  assert.equal(googleDetail.hasPassword, false);

  const afterGoogleSet = await svc.changePassword(
    { _id: sampleId, memberType: MemberType.USER, memberNick: "tester_nick" },
    { newPassword: "GoogleLocal1" }
  );
  assert.equal(afterGoogleSet.hasPassword, true);
  assert.equal(findMock.mock.callCount(), 6);
  assert.equal(updatePwdMock.mock.callCount(), 2);

  mock.restoreAll();
});
