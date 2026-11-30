import crypto from "crypto";
import { Request, Response } from "express";
import { sendAdminAlert } from "../../libs/adminResponse";
import Errors, { HTTPCode, Message } from "../../libs/Errors";
import { Member, SessionMember } from "../../libs/types/member";
import { cleanupRequestUploads, storedPath } from "../../libs/uploader";
import { adminLoginSchema, adminSignupSchema, parse, totpCodeSchema } from "../../libs/validation";
import AdminSecurityService from "../../services/AdminSecurity.service";
import MemberService from "../../services/Member.service";
import OrderService from "../../services/Order.service";
import ProductService from "../../services/Product.service";
import { adminErrorMessage } from "./shared";

const memberService = new MemberService();
const orderService = new OrderService();
const productService = new ProductService();
const adminSecurity = new AdminSecurityService();

/**
 * Starts a fresh session on login (prevents session fixation).
 * Plain-JSON identity avoids BSON ObjectId mismatches with session drivers.
 */
function establishSession(req: Request, member: Member): Promise<void> {
  const sessionMember: SessionMember = {
    _id: String(member._id),
    memberType: member.memberType,
    memberNick: member.memberNick,
    memberPhone: member.memberPhone,
    memberImage: member.memberImage,
  };
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.member = sessionMember;
      req.session.csrfToken = crypto.randomBytes(24).toString("hex");
      req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
    });
  });
}

function startTwoFactorStep(req: Request, adminId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.pending2faAdminId = adminId;
      req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
    });
  });
}

export const adminAuthController = {
  goHome: async (_req: Request, res: Response) => {
    const [orderMetrics, productMetrics, userCount] = await Promise.all([
      orderService.getAdminDashboardMetrics(),
      productService.getProductDashboardMetrics(),
      memberService.countUsers(),
    ]);
    res.render("home", { orderMetrics, productMetrics, userCount });
  },

  getLogin: (_req: Request, res: Response) => res.render("login"),

  getSignup: (_req: Request, res: Response) => res.render("signup"),

  processSignup: async (req: Request, res: Response) => {
    try {
      const input = parse(adminSignupSchema, req.body);
      const memberImage = req.file ? storedPath(req.file) : undefined;
      const member = await memberService.processSignup({ ...input, memberImage });
      await establishSession(req, member);
      res.redirect("/admin/product/all");
    } catch (err) {
      void cleanupRequestUploads(req);
      sendAdminAlert(res, adminErrorMessage(err), "/admin/signup");
    }
  },

  processLogin: async (req: Request, res: Response) => {
    try {
      const member = await memberService.processLogin(parse(adminLoginSchema, req.body));
      if (await adminSecurity.isTotpEnabled(String(member._id))) {
        await startTwoFactorStep(req, String(member._id));
        return res.redirect("/admin/login/2fa");
      }
      await establishSession(req, member);
      res.redirect("/admin/product/all");
    } catch (err) {
      sendAdminAlert(res, adminErrorMessage(err), "/admin/login");
    }
  },

  getLoginTwoFactor: (req: Request, res: Response) => {
    if (!req.session?.pending2faAdminId) return res.redirect("/admin/login");
    res.render("login-2fa");
  },

  processLoginTwoFactor: async (req: Request, res: Response) => {
    const adminId = req.session?.pending2faAdminId;
    if (!adminId) return res.redirect("/admin/login");
    try {
      const { code } = parse(totpCodeSchema, req.body);
      if (!(await adminSecurity.verifyTotp(adminId, code))) {
        throw new Errors(HTTPCode.UNAUTHORIZED, Message.INVALID_2FA_CODE);
      }
      const member = await memberService.getAdminForSession(adminId);
      await establishSession(req, member);
      res.redirect("/admin/product/all");
    } catch (err) {
      sendAdminAlert(res, adminErrorMessage(err), "/admin/login/2fa");
    }
  },

  logout: (req: Request, res: Response) => {
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.redirect("/admin/login");
    });
  },

  checkAuthSession: (req: Request, res: Response) => {
    const member = req.session?.member;
    res.json({ authenticated: Boolean(member), memberNick: member?.memberNick ?? null });
  },
};
