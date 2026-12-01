import crypto from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
const { hash, compare } = bcrypt;
import User from "../models/User.js";
import Article from "../models/Article.js";
import { ApiError } from "../handler/error.js";
import fixedWindowLimiter from "../handler/rate-limit.js";
import {
  extractBuffer,
  optimizeAvatarDataUrl,
  invalidateAvatarImage,
  serveCachedImage,
} from "../lib/imageOptimizer.js";

const authRouter = Router();

const loginLimiter = fixedWindowLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Quá nhiều lần thử đăng nhập, vui lòng thử lại sau 15 phút.",
});

const signupLimiter = fixedWindowLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: "Quá nhiều yêu cầu đăng ký từ thiết bị này, vui lòng thử lại sau.",
});

const googleAuthLimiter = fixedWindowLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Quá nhiều yêu cầu xác thực Google, vui lòng thử lại sau.",
});

const avatarUploadLimiter = fixedWindowLimiter({
  windowMs: 10 * 60 * 1000,
  max: 12,
  message: "Bạn đổi ảnh đại diện quá nhanh, vui lòng thử lại sau ít phút.",
});

function normalizeGoogleAvatarUrl(rawUrl) {
  const val = String(rawUrl || "").trim();
  if (!val || !/^https:\/\//i.test(val) || val.length > 1000) return "";
  if (val.includes("googleusercontent.com")) {
    return val.replace(/=s\d+(-c)?$/i, "=s256-c");
  }
  return val;
}

const USERNAME_MIN = 3;
const USERNAME_MAX = 30;
const EMAIL_MAX = 254;
const PASSWORD_MIN = 6;
const PASSWORD_MAX = 72;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9._-]+$/;
const SAFE_HOST_RE = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return next(ApiError.unauthorized("Vui lòng đăng nhập"));
  }
  next();
}

function normalizeIdentity(raw) {
  const value = String(raw ?? "").trim();
  return value.includes("@") ? value.toLowerCase() : value;
}

function regenerateSession(req) {
  return new Promise((resolve, reject) =>
    req.session.regenerate((err) => (err ? reject(err) : resolve()))
  );
}

function saveSession(req) {
  return new Promise((resolve, reject) =>
    req.session.save((err) => (err ? reject(err) : resolve()))
  );
}

function isUniqueViolation(err) {
  return err?.code === 11000;
}

function validatePassword(password, { label = "Mật khẩu" } = {}) {
  if (password.length < PASSWORD_MIN) {
    return ApiError.badRequest(`${label} phải có ít nhất ${PASSWORD_MIN} ký tự`);
  }
  if (password.length > PASSWORD_MAX) {
    return ApiError.badRequest(`${label} dài tối đa ${PASSWORD_MAX} ký tự`);
  }
  return null;
}

/**
 * Xác định tự động địa chỉ gốc (Origin) của trang web hiện tại từ HTTP Request
 * (Cloudflare Tunnel / tên miền thật / LAN / localhost) để KHÔNG BAO GIỜ nhảy nhầm về localhost.
 */
function resolveWebOrigin(req) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const proto =
    forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : req.protocol === "https"
      ? "https"
      : "http";

  const rawHost = String(
    req.headers["x-forwarded-host"] || req.headers.host || ""
  )
    .split(",")[0]
    .trim();

  if (rawHost && SAFE_HOST_RE.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }
  return `http://localhost:${process.env.PORT || 3000}`;
}

authRouter.post("/signup", signupLimiter, async (req, res, next) => {
  try {
    const username = String(req.body?.username ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const confirmPassword = req.body?.confirmPassword;

    if (!username || !email || !password) {
      return next(ApiError.badRequest("Vui lòng nhập đầy đủ thông tin"));
    }
    if (
      username.length < USERNAME_MIN ||
      username.length > USERNAME_MAX ||
      !USERNAME_RE.test(username)
    ) {
      return next(
        ApiError.badRequest(
          `Tên đăng nhập phải từ ${USERNAME_MIN}-${USERNAME_MAX} ký tự, chỉ gồm chữ, số và dấu . _ -`
        )
      );
    }
    if (email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
      return next(ApiError.badRequest("Email không hợp lệ"));
    }
    const passwordError = validatePassword(password);
    if (passwordError) return next(passwordError);
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return next(ApiError.badRequest("Mật khẩu xác nhận không khớp"));
    }

    const exists = await User.findOne({ $or: [{ username }, { email }] }).lean();
    if (exists) {
      return next(ApiError.conflict("Tên đăng nhập hoặc email đã tồn tại"));
    }

    const hashPass = await hash(password, 12);
    const user = await User.create({
      username,
      email,
      password: hashPass,
      role: "customer",
    });

    await regenerateSession(req);
    req.session.userId = user._id.toString();
    req.session.username = user.username;
    req.session.role = user.role;
    await saveSession(req);

    res.json({
      success: true,
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    next(
      isUniqueViolation(err)
        ? ApiError.conflict("Tên đăng nhập hoặc email đã tồn tại")
        : err
    );
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const identity = normalizeIdentity(req.body?.username);
    const password = String(req.body?.password ?? "");

    if (!identity || !password) {
      return next(
        ApiError.badRequest("Vui lòng nhập tên đăng nhập và mật khẩu")
      );
    }

    const user = await User.findOne({
      $or: [{ username: identity }, { email: identity }],
    });
    if (!user || !user.password) {
      return next(ApiError.unauthorized("Sai tên đăng nhập hoặc mật khẩu"));
    }

    const match = await compare(password, user.password);
    if (!match) {
      return next(ApiError.unauthorized("Sai tên đăng nhập hoặc mật khẩu"));
    }

    await regenerateSession(req);
    req.session.userId = user._id.toString();
    req.session.username = user.username;
    req.session.role = user.role || "customer";
    req.session.avatar = user.avatar || "";
    await saveSession(req);

    res.json({
      success: true,
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role || "customer",
      avatar: user.avatar || "",
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Tìm hoặc tự động tạo tài khoản từ hồ sơ Google ĐÃ ĐƯỢC XÁC THỰC CHỮ KÝ
 */
async function findOrCreateGoogleUser(profile) {
  const queryConditions = [{ email: profile.email }];
  if (profile.googleId) queryConditions.push({ googleId: profile.googleId });

  const googlePictureUrl = normalizeGoogleAvatarUrl(profile.avatar);
  let user = await User.findOne({ $or: queryConditions });
  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    let baseUsername = (profile.name || profile.email.split("@")[0])
      .toLowerCase()
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 24);

    if (baseUsername.length < USERNAME_MIN) {
      baseUsername = "user_" + baseUsername;
    }

    let finalUsername = baseUsername;
    let counter = 1;
    while (await User.findOne({ username: finalUsername }).select("_id").lean()) {
      finalUsername = `${baseUsername.slice(0, 18)}_${counter++}`;
    }

    const randomPassword = await hash(
      crypto.randomBytes(32).toString("hex"),
      12
    );
    user = await User.create({
      username: finalUsername,
      email: profile.email,
      password: randomPassword,
      googleId: profile.googleId || null,
      avatar: googlePictureUrl,
      role: "customer",
    });
  } else {
    let changed = false;
    if (profile.googleId && !user.googleId) {
      user.googleId = profile.googleId;
      changed = true;
    }
    const hasCustomUploadedAvatar =
      Boolean(user.avatarData?.data) ||
      String(user.avatar || "").startsWith("/api/auth/avatar/");
    if (
      googlePictureUrl &&
      !hasCustomUploadedAvatar &&
      user.avatar !== googlePictureUrl
    ) {
      user.avatar = googlePictureUrl;
      changed = true;
    }
    if (changed) {
      await user.save();
      if (user.avatar) {
        await Article.updateMany(
          { authorId: user._id },
          { $set: { avatar: user.avatar } }
        ).catch(() => {});
      }
    }
  }

  return { user, isNewUser };
}

// 1. Endpoint trả về cấu hình Google Client ID cho Frontend
authRouter.get("/google/config", (req, res) => {
  res.json({
    configured: Boolean(process.env.GOOGLE_CLIENT_ID),
    clientId: process.env.GOOGLE_CLIENT_ID || "",
  });
});

// 2. Endpoint khởi động luồng Google OAuth 2.0 theo đúng tên miền web hiện tại (không nhảy về localhost)
authRouter.get("/google", googleAuthLimiter, async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return res.redirect(
      `/login?error=${encodeURIComponent(
        "Chưa cấu hình GOOGLE_CLIENT_ID trên máy chủ"
      )}`
    );
  }

  const webOrigin = resolveWebOrigin(req);
  const redirectUri = `${webOrigin}/api/auth/google/callback`;
  const scope = encodeURIComponent("openid email profile");
  const state = crypto.randomBytes(24).toString("hex");

  req.session.oauthState = state;
  req.session.oauthRedirectUri = redirectUri;
  await saveSession(req).catch(() => {});

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&response_type=code&scope=${scope}&state=${state}&prompt=select_account`;

  res.redirect(googleAuthUrl);
});

// 3. Endpoint tiếp nhận Authorization Code từ Google và trả thẳng về đường dẫn tương đối trên web hiện tại
authRouter.get("/google/callback", googleAuthLimiter, async (req, res) => {
  try {
    const { code, error, state } = req.query;

    if (error) {
      return res.redirect(
        `/login?error=${encodeURIComponent("Đã hủy xác thực Google")}`
      );
    }

    const expectedState = req.session?.oauthState;
    if (!state || !expectedState || String(state) !== String(expectedState)) {
      return res.redirect(
        `/login?error=${encodeURIComponent(
          "Phiên xác thực OAuth không hợp lệ hoặc đã hết hạn. Vui lòng thử lại."
        )}`
      );
    }

    if (!code || typeof code !== "string") {
      return res.redirect(
        `/login?error=${encodeURIComponent(
          "Không nhận được mã ủy quyền từ Google"
        )}`
      );
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const webOrigin = resolveWebOrigin(req);
    const redirectUri =
      req.session?.oauthRedirectUri || `${webOrigin}/api/auth/google/callback`;

    delete req.session.oauthState;
    delete req.session.oauthRedirectUri;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!tokenRes.ok) {
      return res.redirect(
        `/login?error=${encodeURIComponent(
          "Không thể xác thực mã token từ Google"
        )}`
      );
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    const userInfoRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!userInfoRes.ok) {
      return res.redirect(
        `/login?error=${encodeURIComponent(
          "Không thể lấy thông tin người dùng từ Google API"
        )}`
      );
    }

    const gUser = await userInfoRes.json();
    const email = String(gUser.email || "").toLowerCase().trim();
    const emailVerified =
      gUser.email_verified === true || gUser.email_verified === "true";

    if (!email || !emailVerified) {
      return res.redirect(
        `/login?error=${encodeURIComponent(
          "Tài khoản Google chưa xác minh email"
        )}`
      );
    }

    const { user } = await findOrCreateGoogleUser({
      email,
      name: gUser.name || email.split("@")[0],
      avatar: gUser.picture || "",
      googleId: gUser.sub,
    });

    await regenerateSession(req);
    req.session.userId = user._id.toString();
    req.session.username = user.username;
    req.session.role = user.role || "customer";
    req.session.avatar = user.avatar || "";
    await saveSession(req);

    // Chuyển hướng tương đối ngay trên tên miền web hiện tại (không bao giờ trả về localhost)
    res.redirect("/login?google_login=success");
  } catch (err) {
    console.error("[Google OAuth Exception]:", err?.message || err);
    res.redirect(
      `/login?error=${encodeURIComponent(
        "Lỗi kết nối khi xác thực với Google"
      )}`
    );
  }
});

/**
 * 4. Endpoint đăng nhập Google trực tiếp trên trang web (Google Identity Services Popup / ID Token)
 * BẢO MẬT: Bắt buộc xác minh token thật với máy chủ Google và khớp đúng GOOGLE_CLIENT_ID.
 * Tuyệt đối KHÔNG chấp nhận email/googleId thô từ client gửi lên.
 */
authRouter.post("/google", googleAuthLimiter, async (req, res, next) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return next(
        ApiError.badRequest("Máy chủ chưa cấu hình GOOGLE_CLIENT_ID")
      );
    }

    const { credential, accessToken } = req.body ?? {};
    if (!credential && !accessToken) {
      return next(
        ApiError.unauthorized(
          "Thiếu mã xác thực Google hợp lệ (credential hoặc accessToken)"
        )
      );
    }

    let verifiedProfile = null;

    // Trường hợp A: Xác minh Google ID Token (credential từ Google Sign-In button / One Tap)
    if (credential && typeof credential === "string") {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(
          credential
        )}`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!verifyRes.ok) {
        return next(
          ApiError.unauthorized("Mã Google ID Token không hợp lệ hoặc đã hết hạn")
        );
      }
      const gInfo = await verifyRes.json();
      const emailVerified =
        gInfo.email_verified === "true" || gInfo.email_verified === true;
      if (gInfo.aud !== clientId || !emailVerified || !gInfo.email) {
        return next(
          ApiError.unauthorized("Token Google không khớp ứng dụng hoặc chưa xác minh email")
        );
      }
      verifiedProfile = {
        email: String(gInfo.email).toLowerCase().trim(),
        name: gInfo.name || String(gInfo.email).split("@")[0],
        avatar: gInfo.picture || "",
        googleId: String(gInfo.sub || ""),
      };
    } else if (accessToken && typeof accessToken === "string") {
      // Trường hợp B: Xác minh Google OAuth2 Access Token từ Popup trực tiếp trên web (initTokenClient)
      const [tokenCheckRes, userInfoRes] = await Promise.all([
        fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(
            accessToken
          )}`,
          { signal: AbortSignal.timeout(10000) }
        ),
        fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        }),
      ]);

      if (!tokenCheckRes.ok || !userInfoRes.ok) {
        return next(
          ApiError.unauthorized("Phiên xác thực Google không hợp lệ hoặc đã hết hạn")
        );
      }

      const [tokenMeta, gUser] = await Promise.all([
        tokenCheckRes.json(),
        userInfoRes.json(),
      ]);

      const audMatches =
        tokenMeta.aud === clientId || tokenMeta.azp === clientId;
      const emailVerified =
        gUser.email_verified === true || gUser.email_verified === "true";

      if (!audMatches || !emailVerified || !gUser.email) {
        return next(
          ApiError.unauthorized("Token Google không thuộc ứng dụng này")
        );
      }

      verifiedProfile = {
        email: String(gUser.email).toLowerCase().trim(),
        name: gUser.name || String(gUser.email).split("@")[0],
        avatar: gUser.picture || "",
        googleId: String(gUser.sub || ""),
      };
    }

    if (!verifiedProfile?.email || !EMAIL_RE.test(verifiedProfile.email)) {
      return next(ApiError.unauthorized("Không thể xác minh tài khoản Google"));
    }

    const { user, isNewUser } = await findOrCreateGoogleUser(verifiedProfile);

    await regenerateSession(req);
    req.session.userId = user._id.toString();
    req.session.username = user.username;
    req.session.role = user.role || "customer";
    req.session.avatar = user.avatar || "";
    await saveSession(req);

    res.json({
      success: true,
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      role: user.role || "customer",
      isNew: isNewUser,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/change-password", requireAuth, loginLimiter, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword ?? "");
    const newPassword = String(req.body?.newPassword ?? "");
    const confirmPassword = req.body?.confirmPassword;

    if (!currentPassword || !newPassword) {
      return next(ApiError.badRequest("Vui lòng nhập đầy đủ mật khẩu"));
    }
    const passwordError = validatePassword(newPassword, {
      label: "Mật khẩu mới",
    });
    if (passwordError) return next(passwordError);
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return next(ApiError.badRequest("Mật khẩu xác nhận không khớp"));
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      return next(ApiError.notFound("Không tìm thấy tài khoản"));
    }

    const match = await compare(currentPassword, user.password);
    if (!match) {
      return next(ApiError.unauthorized("Mật khẩu hiện tại không đúng"));
    }

    const hashPass = await hash(newPassword, 12);
    user.password = hashPass;
    await user.save();

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("vc.sid");
    res.json({ success: true });
  });
});

authRouter.get("/me", async (req, res) => {
  if (!req.session?.userId) {
    return res.json({ loggedIn: false });
  }
  try {
    const user = await User.findById(req.session.userId).select(
      "username email role avatar createdAt"
    );
    if (!user) {
      return res.json({ loggedIn: false });
    }
    res.json({
      loggedIn: true,
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role || "customer",
      avatar: user.avatar || "",
      created_at: user.createdAt,
    });
  } catch {
    res.json({ loggedIn: false });
  }
});

/**
 * POST /api/auth/avatar
 * Nhận ảnh đại diện tải lên từ trang cá nhân, cắt vuông & thu phóng về 256x256 WebP
 * bằng sharp rồi lưu vào MongoDB.
 */
authRouter.post("/avatar", requireAuth, avatarUploadLimiter, async (req, res, next) => {
  try {
    const rawAvatar = req.body?.avatar;
    if (!rawAvatar || typeof rawAvatar !== "string") {
      return next(ApiError.badRequest("Vui lòng chọn file ảnh hợp lệ"));
    }

    const optimized = await optimizeAvatarDataUrl(rawAvatar, 256);
    if (!optimized || !optimized.data) {
      return next(
        ApiError.badRequest(
          "Định dạng ảnh không hợp lệ hoặc quá lớn (chỉ hỗ trợ PNG, JPG, WebP, GIF dưới 6MB)"
        )
      );
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      return next(ApiError.notFound("Không tìm thấy tài khoản"));
    }

    const userIdStr = user._id.toString();
    const avatarUrl = `/api/auth/avatar/${userIdStr}?v=${Date.now()}`;

    user.avatarData = {
      data: optimized.data,
      contentType: optimized.contentType || "image/webp",
    };
    user.avatar = avatarUrl;
    await user.save();

    invalidateAvatarImage(userIdStr);
    req.session.avatar = avatarUrl;
    await saveSession(req).catch(() => {});

    // Đồng bộ avatar cho các bài viết Blog của tác giả này
    await Article.updateMany(
      { authorId: user._id },
      { $set: { avatar: avatarUrl } }
    ).catch(() => {});

    res.json({
      success: true,
      avatar: avatarUrl,
      sizeBytes: optimized.data.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/avatar/:userId
 * Phục vụ ảnh đại diện 256x256 WebP qua bộ nhớ đệm LRU + ETag
 */
authRouter.get("/avatar/:userId", async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(404).send("Avatar not found");
    }

    await serveCachedImage(req, res, {
      cacheNamespace: "avatar",
      slug: userId,
      width: req.query.w,
      loader: async () => {
        if (mongoose.connection.readyState !== 1) return null;
        const u = await User.findById(userId).select("avatarData").lean();
        if (!u?.avatarData?.data) return null;
        const buf = extractBuffer(u.avatarData.data);
        if (!buf || buf.length === 0) return null;
        return {
          data: buf,
          contentType: u.avatarData.contentType || "image/webp",
        };
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/users", requireAuth, async (req, res, next) => {
  try {
    const users = await User.find()
      .select("username createdAt")
      .sort({ _id: -1 })
      .limit(50)
      .lean();
    res.json(
      users.map((u) => ({
        id: u._id.toString(),
        username: u.username,
        created_at: u.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

export default authRouter;
