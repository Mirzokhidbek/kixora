import { Request, Response } from "express";
import { MemberStatus } from "../../libs/enums/member.enum";
import Errors, { HTTPCode, Message } from "../../libs/Errors";
import {
  adminListSchema,
  adminPointsSchema,
  adminSignupSchema,
  adminStatusSchema,
  adminUserUpdateSchema,
  parse,
  totpCodeSchema,
} from "../../libs/validation";
import AdminSecurityService from "../../services/AdminSecurity.service";
import MemberService from "../../services/Member.service";
import { ADMIN_PAGE_SIZE, adminPagination } from "./shared";

const memberService = new MemberService();
const adminSecurity = new AdminSecurityService();

export const adminMembersController = {
  getUsers: async (req: Request, res: Response) => {
    const { page } = parse(adminListSchema, req.query);
    const { users, total } = await memberService.getUsers(page, ADMIN_PAGE_SIZE);
    res.render("users", { users, pagination: adminPagination(page, total, "/admin/user/all") });
  },

  updateChosenUser: async (req: Request, res: Response) => {
    const data = await memberService.updateChosenUser(parse(adminUserUpdateSchema, req.body));
    res.status(HTTPCode.OK).json({ data });
  },

  updateMemberPoints: async (req: Request, res: Response) => {
    const { points } = parse(adminPointsSchema, req.body);
    const data = await memberService.updateMemberPointsByAdmin(String(req.params.id), points);
    res.status(HTTPCode.OK).json({ data });
  },

  getSecurity: async (req: Request, res: Response) => {
    const [admins, totpEnabled] = await Promise.all([
      adminSecurity.listAdmins(),
      adminSecurity.isTotpEnabled(req.member!._id),
    ]);
    let setup: { secret: string; qrDataUrl: string } | null = null;
    if (!totpEnabled) {
      setup = await adminSecurity.startTotpSetup(req.member!.memberNick);
      req.session.pendingTotpSecret = setup.secret;
    }
    res.render("security", { admins, totpEnabled, setup, currentAdminId: req.member!._id });
  },

  enableTotp: async (req: Request, res: Response) => {
    const { code } = parse(totpCodeSchema, req.body);
    const secret = req.session.pendingTotpSecret;
    if (!secret) throw new Errors(HTTPCode.BAD_REQUEST, Message.INVALID_2FA_CODE);
    await adminSecurity.confirmTotpSetup(req.member!._id, secret, code);
    delete (req.session as { pendingTotpSecret?: string }).pendingTotpSecret;
    res.status(HTTPCode.OK).json({ enabled: true });
  },

  disableTotp: async (req: Request, res: Response) => {
    const { code } = parse(totpCodeSchema, req.body);
    await adminSecurity.disableTotp(req.member!._id, code);
    res.status(HTTPCode.OK).json({ enabled: false });
  },

  createAdmin: async (req: Request, res: Response) => {
    const input = parse(adminSignupSchema, req.body);
    res.status(HTTPCode.CREATED).json({ data: await adminSecurity.createAdmin(input) });
  },

  setAdminStatus: async (req: Request, res: Response) => {
    const { memberStatus } = parse(adminStatusSchema, req.body);
    await adminSecurity.setAdminStatus(
      req.member!._id,
      String(req.params.id),
      memberStatus as MemberStatus.ACTIVE | MemberStatus.BLOCK
    );
    res.status(HTTPCode.OK).json({ updated: true });
  },
};
