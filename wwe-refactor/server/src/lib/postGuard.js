import mongoose from "mongoose";
import User from "../models/User.js";
import Article from "../models/Article.js";
import { ApiError } from "../handler/error.js";

// Mỗi tài khoản chỉ được đăng tối đa 1 bài trong 10 phút (600.000 ms)
export const POST_COOLDOWN_MS = 10 * 60 * 1000;

function formatRemainingWait(remainingMs) {
  const totalSec = Math.max(1, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return secs > 0 ? `${mins} phút ${secs} giây` : `${mins} phút`;
  }
  return `${secs} giây`;
}

/**
 * Xác thực người dùng đã đăng nhập và có tài khoản hợp lệ trong MongoDB.
 */
export async function requireVerifiedAccount(req) {
  const userId = req.session?.userId;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    throw ApiError.unauthorized(
      "Bạn cần đăng nhập tài khoản để có thể đăng bài hoặc tương tác."
    );
  }

  const user = await User.findById(userId)
    .select("_id username email avatar role lastPostAt")
    .lean();

  if (!user) {
    if (req.session) {
      req.session.destroy(() => {});
    }
    throw ApiError.unauthorized(
      "Tài khoản không tồn tại hoặc phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  return user;
}

/**
 * Kiểm tra và khóa slot đăng bài 10 phút cho 1 tài khoản (chống gửi trùng đồng thời & chống lách luật xóa bài).
 * Trả về hàm rollback `releaseSlot()` để khôi phục nếu quá trình lưu bài bị lỗi dữ liệu đầu vào.
 */
export async function acquireAccountPostSlot(userId) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - POST_COOLDOWN_MS);

  // 1. Kiểm tra bài viết Blog gần nhất của tài khoản này trong 10 phút qua
  const [recentArticle, currentUser] = await Promise.all([
    Article.findOne({ authorId: userId, createdAt: { $gt: cutoff } })
      .select("createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    User.findById(userId).select("lastPostAt").lean(),
  ]);

  const timestamps = [
    recentArticle?.createdAt ? new Date(recentArticle.createdAt).getTime() : 0,
    currentUser?.lastPostAt ? new Date(currentUser.lastPostAt).getTime() : 0,
  ];
  const latestPostMs = Math.max(...timestamps);

  if (latestPostMs > cutoff.getTime()) {
    const remainingMs = latestPostMs + POST_COOLDOWN_MS - now.getTime();
    throw ApiError.tooManyRequests(
      `Mỗi tài khoản chỉ được phép đăng 1 bài trong 10 phút. Vui lòng thử lại sau ${formatRemainingWait(remainingMs)}.`
    );
  }

  // 2. Atomic lock trên User.lastPostAt để chống gửi 2 request song song cùng mili-giây
  const previousLastPostAt = currentUser?.lastPostAt || null;
  const claimed = await User.findOneAndUpdate(
    {
      _id: userId,
      $or: [{ lastPostAt: null }, { lastPostAt: { $exists: false } }, { lastPostAt: { $lte: cutoff } }],
    },
    { $set: { lastPostAt: now } },
    { new: true }
  ).lean();

  if (!claimed) {
    const fresh = await User.findById(userId).select("lastPostAt").lean();
    const waitMs = fresh?.lastPostAt
      ? Math.max(1000, new Date(fresh.lastPostAt).getTime() + POST_COOLDOWN_MS - Date.now())
      : POST_COOLDOWN_MS;
    throw ApiError.tooManyRequests(
      `Mỗi tài khoản chỉ được phép đăng 1 bài trong 10 phút. Vui lòng thử lại sau ${formatRemainingWait(waitMs)}.`
    );
  }

  return async function releaseSlot() {
    await User.updateOne(
      { _id: userId },
      { $set: { lastPostAt: previousLastPostAt } }
    ).catch(() => {});
  };
}
