import { Router } from "express";
import memberController from "../controllers/member.controller";
import makeUploader from "../libs/uploader";
import { authLimiter, contactLimiter, engagementLimiter } from "../libs/rateLimiter";
import { noSqlSanitizer } from "../libs/sanitizer";
import { verifyAuth } from "../middlewares/auth";

/**
 * ============================================================================
 * Member Domain Routes
 * ============================================================================
 * Method | Path                     | Auth           | Purpose
 * -------|--------------------------|----------------|------------------------
 * GET    | /member/restaurant       | Public         | Store public profile
 * GET    | /member/top-users        | Public         | Top 4 loyalty members
 * POST   | /member/signup           | Rate-limited   | Register new member
 * POST   | /member/login            | Rate-limited   | Password login
 * POST   | /member/google-login     | Rate-limited   | Google OAuth login
 * POST   | /member/logout           | Public         | Clear access token
 * POST   | /member/password/forgot  | Rate-limited   | Request password reset
 * POST   | /member/password/reset   | Rate-limited   | Complete password reset
 * POST   | /member/password/change  | Required+Limit | Authenticated password change
 * GET    | /member/detail           | Required       | Authenticated profile
 * POST   | /member/update           | Required       | Update profile / avatar (legacy)
 * PATCH  | /member/me               | Required       | Update profile / fit preferences
 * ============================================================================
 */
const router = Router();

router.get("/member/restaurant", memberController.getRestaurant);
router.get("/member/top-users", memberController.getTopUsers);
router.post("/member/signup", authLimiter, memberController.signup);
router.post("/member/login", authLimiter, memberController.login);
router.post("/member/google-login", authLimiter, memberController.googleLogin);
router.post("/member/logout", memberController.logout);
router.post("/member/password/forgot", contactLimiter, memberController.forgotPassword);
router.post("/member/password/reset", authLimiter, memberController.resetPassword);
router.post("/member/password/change", verifyAuth, authLimiter, memberController.changePassword);
router.get("/member/detail", verifyAuth, memberController.getMemberDetail);
router.post(
  "/member/update",
  verifyAuth,
  engagementLimiter,
  makeUploader("members").single("memberImage"),
  noSqlSanitizer,
  memberController.updateMember
);
router.patch(
  "/member/me",
  verifyAuth,
  engagementLimiter,
  makeUploader("members").single("memberImage"),
  noSqlSanitizer,
  memberController.updateMember
);

export default router;
