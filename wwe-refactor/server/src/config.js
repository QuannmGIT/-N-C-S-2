import "./dns.js";
import path from "node:path";
import crypto from "node:crypto";
import dotenv from "dotenv";
dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });
import MongoStore from "connect-mongo";

const mongoUri =
  process.env.MONGODB_URI || "mongodb://localhost:27017/voltcore_db";

const sessionStore = MongoStore.create({
  mongoUrl: mongoUri,
  collectionName: "sessions",
  ttl: 24 * 60 * 60, // 1 ngày
});

// Bắt lỗi connection event từ MongoStore để không gây sập process
sessionStore.on("error", (err) => {
  console.warn("⚠️ MongoStore session warning:", err.message);
});

const sessionSecret =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 24
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString("hex");

export const config = {
  port: Number(process.env.PORT) || 3000,
  mongoUri,
  store: sessionStore,
  name: "vc.sid",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24,
    httpOnly: true,
    sameSite: "lax",
    secure: "auto",
  },
};
