import { NextFunction, Request, Response } from "express";
import AuthService from "../services/Auth.service";
import Errors, { HTTPCode, Message } from "../libs/Errors";
import { env } from "../libs/config";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import { sendAdminAlert } from "../libs/adminResponse";
import { cache } from "../libs/cache";
import memberRepository from "../repositories/Member.repository";
import { AuthPayload } from "../libs/types/member";
import { safeEqual } from "../libs/crypto";

const STATUS_TTL_SECONDS = 30;
export const memberStatusKey = (memberId: string) => `member:status:${memberId}`;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function buildAllowedOriginSet(req: Request): Set<string> {
  const allowed = new Set<string>(env.allowedOrigins);
  for (const candidate of [env.appUrl, env.publicUrl]) {
    try {
      allowed.add(new URL(candidate).origin);
    } catch {
      /* ignore malformed config URL */
    }
  }
  const host = req.get("host");
  if (host) {
    allowed.add(`${req.protocol}://${host}`);
  }
  return allowed;
}

/**
 * A JWT stays valid for 24h, so the account status is checked on every request
 * (cached for 30s, and the cache is dropped as soon as an admin changes a status).
 * A blocked or deleted member is locked out immediately instead of at token expiry.
 */
async function isActiveMember(payload: AuthPayload, checkPwdAt = true): Promise<boolean> {
  const key = memberStatusKey(payload._id);
  let state = await cache.get<{ status: string; pwdAt: number }>(key);
  if (!state) {
    const member = await memberRepository.findAuthStateById(payload._id);
    state = {
      status: member?.memberStatus || MemberStatus.DELETE,
      pwdAt: member?.passwordChangedAt ? Math.floor(new Date(member.passwordChangedAt).getTime() / 1000) : 0,
    };
    await cache.set(key, state, STATUS_TTL_SECONDS);
  }
  // tokens issued before a password reset no longer work (not applicable to session-only checks)
  if (checkPwdAt && state.pwdAt && (payload.iat ?? 0) < state.pwdAt) return false;
  return state.status === MemberStatus.ACTIVE;
}

const authService = new AuthService();

/** Reads the JWT from an explicit `Authorization: Bearer` header or the httpOnly cookie */
export const extractToken = (req: Request): string | undefined => {
  const header = req.headers["authorization"];
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  const cookieToken = req.cookies?.["accessToken"];
  if (cookieToken) return cookieToken;
  return undefined;
};

/**
 * Origin/Referer check for cookie-authenticated SPA mutations.
 * Blocks cross-site CSRF on endpoints accepting `accessToken` cookies while permitting
 * Bearer-authenticated API callers and trusted origins/proxy requests.
 */
export const verifySpaOrigin = (req: Request, res: Response, next: NextFunction) => {
  if (!MUTATING_METHODS.has(req.method)) return next();
  if (req.path.startsWith("/admin")) return next();
  if (req.headers["authorization"]?.startsWith("Bearer ")) return next();
  if (!req.cookies?.["accessToken"]) return next();

  const allowed = buildAllowedOriginSet(req);
  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.trim()) {
    if (allowed.has(origin.trim())) return next();
    return res.status(HTTPCode.FORBIDDEN).json({ code: HTTPCode.FORBIDDEN, message: Message.INVALID_CSRF });
  }

  const referer = req.headers.referer;
  if (typeof referer === "string" && referer.trim()) {
    try {
      if (allowed.has(new URL(referer).origin)) return next();
    } catch {
      /* invalid referer rejected below */
    }
    return res.status(HTTPCode.FORBIDDEN).json({ code: HTTPCode.FORBIDDEN, message: Message.INVALID_CSRF });
  }

  const secFetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
  if (secFetchSite === "cross-site") {
    return res.status(HTTPCode.FORBIDDEN).json({ code: HTTPCode.FORBIDDEN, message: Message.INVALID_CSRF });
  }
  return next();
};

/** SPA: mandatory authentication */
export const verifyAuth = async (req: Request, _res: Response, next: NextFunction) => {
  const token = extractToken(req);
  if (!token) throw new Errors(HTTPCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
  const payload = await authService.checkAuth(token);
  if (!(await isActiveMember(payload))) throw new Errors(HTTPCode.FORBIDDEN, Message.BLOCKED_USER);
  req.member = payload;
  next();
};

/** SPA: optional authentication (invalid/expired tokens are ignored) */
export const retrieveAuth = async (req: Request, _res: Response, next: NextFunction) => {
  const token = extractToken(req);
  if (token) {
    const payload = await authService.checkAuth(token).catch(() => undefined);
    const active = payload ? await isActiveMember(payload).catch(() => false) : false;
    if (payload && active) req.member = payload;
  }
  next();
};

/** Admin (BSSR): session must belong to an ACTIVE admin (a deactivated admin is locked out at once) */
export const verifyAdmin = async (req: Request, res: Response, next: NextFunction) => {
  const member = req.session?.member;
  if (
    member?.memberType === MemberType.RESTAURANT &&
    (await isActiveMember({ _id: String(member._id) } as AuthPayload, false))
  ) {
    req.member = { _id: String(member._id), memberType: member.memberType, memberNick: member.memberNick };
    return next();
  }
  // AJAX calls get JSON, page navigations get the login redirect
  if (req.xhr || req.headers.accept?.includes("application/json")) {
    return res.status(HTTPCode.UNAUTHORIZED).json({ code: HTTPCode.UNAUTHORIZED, message: Message.NOT_AUTHENTICATED });
  }
  sendAdminAlert(res, Message.NOT_AUTHENTICATED, "/admin/login", HTTPCode.UNAUTHORIZED);
};

/** SPA & Admin API: accepts active admin session or valid JWT with memberType === RESTAURANT */
export const verifyAdminApi = async (req: Request, res: Response, next: NextFunction) => {
  const member = req.session?.member;
  if (
    member?.memberType === MemberType.RESTAURANT &&
    (await isActiveMember({ _id: String(member._id) } as AuthPayload, false))
  ) {
    req.member = { _id: String(member._id), memberType: member.memberType, memberNick: member.memberNick };
    return next();
  }

  const token = extractToken(req);
  if (!token) {
    return res.status(HTTPCode.UNAUTHORIZED).json({ code: HTTPCode.UNAUTHORIZED, message: Message.NOT_AUTHENTICATED });
  }

  try {
    const payload = await authService.checkAuth(token);
    if (!(await isActiveMember(payload))) {
      return res.status(HTTPCode.FORBIDDEN).json({ code: HTTPCode.FORBIDDEN, message: Message.BLOCKED_USER });
    }
    if (payload.memberType !== MemberType.RESTAURANT) {
      return res.status(HTTPCode.FORBIDDEN).json({ code: HTTPCode.FORBIDDEN, message: Message.NO_DATA_FOUND });
    }
    req.member = payload;
    next();
  } catch {
    return res.status(HTTPCode.UNAUTHORIZED).json({ code: HTTPCode.UNAUTHORIZED, message: Message.NOT_AUTHENTICATED });
  }
};

/**
 * CSRF protection for admin state-changing requests (synchronizer token).
 * The token lives in the session and is sent back as the X-CSRF-Token header
 * (set for all admin AJAX calls in header.ejs) or a _csrf query field (plain forms).
 */
export const verifyCsrf = (req: Request, res: Response, next: NextFunction) => {
  const expected = req.session?.csrfToken;
  const sent = (req.headers["x-csrf-token"] as string | undefined) || (req.query?._csrf as string | undefined) || req.body?._csrf;
  if (expected && typeof sent === "string" && safeEqual(sent, expected)) return next();
  if (req.xhr || req.headers.accept?.includes("application/json")) {
    return res.status(HTTPCode.FORBIDDEN).json({ code: HTTPCode.FORBIDDEN, message: Message.INVALID_CSRF });
  }
  sendAdminAlert(res, Message.INVALID_CSRF, "/admin/product/all", HTTPCode.FORBIDDEN);
};
