import express from "express";
import crypto from "crypto";
import path from "path";
import mongoose from "mongoose";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import session from "express-session";
import ConnectMongoDB from "connect-mongodb-session";
import router from "./router";
import routerAdmin from "./routerAdmin";
import { noSqlSanitizer } from "./libs/sanitizer";
import { MORGAN_FORMAT, env } from "./libs/config";
import { globalLimiter } from "./libs/rateLimiter";
import { errorHandler, notFound } from "./middlewares/errorHandler";
import { verifySpaOrigin } from "./middlewares/auth";
import { contentSecurityPolicy, cspNonce } from "./middlewares/csp";
import { logger } from "./libs/logger";

const MongoDBStore = ConnectMongoDB(session);
const store = new MongoDBStore({ uri: env.mongoUrl, collection: "sessions" });
store.on("error", (error) => {
  logger.warn("Session store connection problem", { err: error });
});

/** 1-ENTRANCE **/
const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

// HTTP security headers + Content-Security-Policy with per-request script nonces
app.use(
  helmet({
    contentSecurityPolicy: false, // configured separately below (needs the nonce)
    crossOriginResourcePolicy: { policy: "cross-origin" }, // lets the SPA display uploaded images
  })
);
app.use(cspNonce);
app.use(contentSecurityPolicy);

// CORS: only configured origins may send credentialed requests
app.use(
  cors({
    origin: (origin, callback) => {
      // Requests without Origin (curl, server-to-server, same-origin navigations)
      if (!origin) return callback(null, true);
      callback(null, env.allowedOrigins.includes(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
    exposedHeaders: ["X-Total-Count"],
  })
);

// Static assets (admin css/js/img) and uploaded images
app.use(express.static(path.resolve("src/public")));
// Upload file names are unique (timestamp + random) and never rewritten, so browsers/CDNs may cache them for a year
const uploadCache = { maxAge: "365d", immutable: true };
if (env.mediaBaseUrl) {
  // Uploads live in S3 behind a CDN: send old-style /uploads links (admin pages, stored paths) there.
  // 301 + long cache: the browser resolves each image URL once.
  app.use("/uploads", (req, res) => {
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.redirect(301, `${env.mediaBaseUrl}/uploads${req.path}`);
  });
}
app.use("/uploads", express.static(env.uploadDir, uploadCache));
app.use("/uploads", express.static(path.resolve("uploads"), uploadCache)); // legacy upload location
app.use("/uploads", (_req, res) => {
  res.status(404).send("File not found");
});
app.use(express.static(path.resolve("public")));

// Rate-limit abusive traffic before running body parsers or sanitizers
app.use(globalLimiter);
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
const aiChatJsonParser = express.json({ limit: "2mb" });
const defaultJsonParser = express.json({ limit: "100kb" });
const AI_CHAT_PATH_RE = /^\/ai\/chat(?:\/stream)?\/?$/;
app.use((req, res, next) => {
  if (AI_CHAT_PATH_RE.test(req.path)) {
    return aiChatJsonParser(req, res, next);
  }
  return defaultJsonParser(req, res, next);
});
app.use(cookieParser());
// path without query string: search terms / ids in queries stay out of the logs
morgan.token("path", (req) => (req as express.Request).originalUrl.split("?")[0]);
app.use(morgan(MORGAN_FORMAT));

// NoSQL query injection protection (removes $ and . keys) and SPA cookie CSRF origin check
app.use(noSqlSanitizer);
app.use(verifySpaOrigin);

/** 2-SESSIONS (admin panel only) **/
app.use(
  "/admin",
  session({
    secret: env.sessionSecret,
    cookie: {
      maxAge: 1000 * 3600 * 6, // 6 hours
      httpOnly: true,
      // The admin panel is same-site, so "lax" blocks cross-site form posts (CSRF)
      sameSite: "lax",
      secure: env.isProduction,
    },
    store,
    resave: false,
    saveUninitialized: false, // no DB session for anonymous visitors
  })
);

app.use("/admin", (req, res, next) => {
  // sessions created before CSRF protection existed get a token on their next request
  if (req.session?.member && !req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString("hex");
  }
  res.locals.member = req.session?.member;
  res.locals.csrfToken = req.session?.csrfToken || "";
  next();
});

/** 3-VIEWS **/
app.set("views", [path.resolve("src/views"), path.join(__dirname, "views")]);
app.set("view engine", "ejs");

/** 4-ROUTERS **/
// Health checks (also reports DB connectivity for the platform)
app.get("/healthz", (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "ok" : "degraded",
    database: dbConnected ? "connected" : "disconnected",
  });
});

app.get("/", (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    message: "KIXORA Luxury Footwear API",
    status: dbConnected ? "healthy" : "degraded",
    database: dbConnected ? "connected" : "disconnected",
  });
});

app.use("/admin", routerAdmin); // BSSR: EJS admin panel
app.use("/", router); // SPA: REST API

app.use(notFound);
app.use(errorHandler);

export default app;
