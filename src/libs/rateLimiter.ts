import rateLimit, { ipKeyGenerator, Options } from "express-rate-limit";
import { clientIp } from "./clientIp";
import { RedisStore } from "rate-limit-redis";
import { getRedis } from "./redis";
import { Request, Response } from "express";
import { sendAdminAlert } from "./adminResponse";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Shared counters in Redis when REDIS_URL is set (limits hold across all server
 * instances); otherwise express-rate-limit's in-memory store.
 */
const redisStore = (prefix: string): Partial<Options> => {
  // count per real visitor, also behind the SPA's /api proxy
  const keyGenerator = (req: Request) => ipKeyGenerator(clientIp(req));
  const redis = getRedis();
  if (!redis) return { keyGenerator };
  return {
    keyGenerator,
    store: new RedisStore({
      prefix: `rl:${prefix}:`,
      sendCommand: (...args: string[]) => redis.sendCommand(args),
    }),
  };
};

/**
 * Helper to check if request originates from localhost / dev environment
 */
const isLocalhost = (req: Request): boolean => {
  if (isProduction) return false;
  const ip = req.ip || req.socket.remoteAddress || "";
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "::ffff:127.0.0.1" ||
    req.hostname === "localhost" ||
    req.headers.host?.startsWith("localhost") === true
  );
};

/**
 * 1. Global API Rate Limiter
 * Generous limits for high-performance eCommerce shopping while protecting against DDoS
 */
export const globalLimiter = rateLimit({
  ...redisStore("globalLimiter"),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 1500 : 25000,
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Too many requests from this IP, please try again after a moment.",
  },
});

/**
 * 2. Strict Authentication Limiter (User Login & Signup)
 * Protects against brute-force password guessing and bot registrations.
 */
export const authLimiter = rateLimit({
  ...redisStore("authLimiter"),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 25 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Too many login/signup attempts from this IP. Please try again in 15 minutes.",
  },
});

/**
 * 3. Strict Admin Authentication Limiter
 * Protects executive admin portal against brute-force attacks.
 */
export const adminAuthLimiter = rateLimit({
  ...redisStore("adminAuthLimiter"),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 15 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  handler: (req: Request, res: Response) => {
    sendAdminAlert(
      res,
      "Too many admin login attempts from this IP! For security, your access is paused for 15 minutes.",
      "/admin/login",
      429
    );
  },
});

/**
 * 5. AI Search Limiter
 * Every AI search costs a paid Gemini call, so it is limited separately.
 */
export const aiSearchLimiter = rateLimit({
  ...redisStore("aiSearchLimiter"),
  windowMs: 1 * 60 * 1000, // 1 minute
  max: isProduction ? 10 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Too many AI searches. Please wait a minute and try again.",
  },
});

/**
 * 4. Order & Checkout Limiter
 * Protects order creation from automated checkout spam.
 */
export const orderLimiter = rateLimit({
  ...redisStore("orderLimiter"),
  windowMs: 1 * 60 * 1000, // 1 minute
  max: isProduction ? 20 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Order creation rate limit reached. Please wait a moment before trying again.",
  },
});


/**
 * 5b. Promo code checks
 * Slows down guessing codes one after another.
 */
export const couponLimiter = rateLimit({
  ...redisStore("couponLimiter"),
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: isProduction ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Too many promo code attempts. Please try again later.",
  },
});

/**
 * 6. Likes & Reviews Limiter
 * Stops scripted like-flipping and review spam.
 */
export const engagementLimiter = rateLimit({
  ...redisStore("engagementLimiter"),
  windowMs: 1 * 60 * 1000, // 1 minute
  max: isProduction ? 30 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Too many actions. Please slow down and try again in a minute.",
  },
});

/**
 * 7. Support / newsletter / account-email limiter
 * Contact form, subscribe, password reset and verification emails.
 */
export const contactLimiter = rateLimit({
  ...redisStore("contactLimiter"),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 5 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => isLocalhost(req),
  message: {
    code: 429,
    message: "Too many requests. Please try again in a few minutes.",
  },
});
