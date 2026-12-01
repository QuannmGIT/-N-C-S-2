import express from "express";
import session from "express-session";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { config } from "./config.js";
import authRouter from "./auth/route.js";
import catalogRouter from "./catalog/route.js";
import adminRouter from "./admin/route.js";
import orderRouter from "./orders/route.js";
import contactRouter from "./contact/route.js";
import { errorHandler } from "./handler/error-handler.js";
import { ApiError } from "./handler/error.js";
import { stripMongoOperators } from "./lib/sanitizeHtml.js";

const DIST = join(import.meta.dirname, "../../electrical-store/dist");
const hasSpa = existsSync(join(DIST, "index.html"));

export default function createApp() {
  const app = express();

  // Tin cậy reverse proxy (Cloudflare Tunnel / Nginx) để nhận đúng HTTPS & IP thật
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Security Headers toàn cục (OWASP Best Practices + hỗ trợ Google OAuth Popup)
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()"
    );
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' https://accounts.google.com https://apis.google.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com https://www.googleapis.com https://api.vietqr.io",
        "frame-src 'self' https://accounts.google.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self' https://accounts.google.com",
      ].join("; ")
    );
    next();
  });

  app.use((req, res, next) => {
    console.log(`[HTTP] ${req.method} ${req.url}`);
    next();
  });

  app.use(express.json({ limit: "12mb" }));
  app.use(express.urlencoded({ extended: true, limit: "12mb" }));

  // Chống NoSQL Operator Injection ($ne, $gt, __proto__...) trên toàn bộ body & query
  app.use((req, res, next) => {
    if (req.body && typeof req.body === "object") {
      stripMongoOperators(req.body);
    }
    if (req.query && typeof req.query === "object") {
      stripMongoOperators(req.query);
    }
    next();
  });

  app.use(
    session({
      name: config.name,
      store: config.store,
      secret: config.secret,
      resave: config.resave,
      saveUninitialized: config.saveUninitialized,
      proxy: config.proxy,
      cookie: config.cookie,
    })
  );

  app.get("/health", (req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/orders", orderRouter);
  app.use("/api/contact", contactRouter);
  app.use("/api", catalogRouter);

  if (hasSpa) {
    app.use(
      express.static(DIST, {
        etag: true,
        maxAge: "7d",
        setHeaders(res, filePath) {
          if (filePath.endsWith("index.html") || /[\\/]styles[\\/].*\.css$/i.test(filePath)) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (
            /[\\/]assets[\\/].*-[a-zA-Z0-9_-]{6,}\.(js|css)$/i.test(filePath)
          ) {
            res.setHeader(
              "Cache-Control",
              "public, max-age=31536000, immutable"
            );
          }
        },
      })
    );

    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path.startsWith("/api") || req.path === "/health") return next();
      res.sendFile(join(DIST, "index.html"));
    });
  }

  app.use((req, res, next) => {
    next(ApiError.notFound(`Route ${req.method} ${req.path} not found`));
  });
  app.use(errorHandler);
  return app;
}
