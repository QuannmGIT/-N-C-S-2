import crypto from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import ContactMessage, { CONTACT_TOPICS } from "../models/ContactMessage.js";
import { ApiError } from "../handler/error.js";
import fixedWindowLimiter from "../handler/rate-limit.js";
import { sanitizePlainText, stripMongoOperators } from "../lib/sanitizeHtml.js";

const contactRouter = Router();

export const SUPPORT_INBOX_EMAIL = "VoltCoreSupport@gmail.com";

const TOPIC_LABELS = {
  consulting: "Tư vấn chọn linh kiện & mạch",
  bom_quote: "Báo giá BOM dự án / Mua số lượng",
  warranty_support: "Bảo hành & Hỗ trợ kỹ thuật",
  order_payment: "Đơn hàng & Thanh toán VietQR",
  feedback_other: "Góp ý / Khác",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Hỗ trợ SĐT Việt Nam: 03x, 05x, 07x, 08x, 09x (10 số), đầu số cố định 02x (10-11 số), hoặc +84...
const VN_PHONE_RE = /^(?:\+?84|0)(?:2\d{8,9}|[35789]\d{8})$/;

const contactSubmitLimiter = fixedWindowLimiter({
  windowMs: 10 * 60 * 1000,
  max: 6,
  message:
    "Bạn đã gửi nhiều yêu cầu liên tiếp. Vui lòng thử lại sau ít phút hoặc gọi trực tiếp Hotline hỗ trợ kỹ thuật.",
});

function buildTicketCode(now = new Date()) {
  // Chuẩn múi giờ Việt Nam (UTC+7)
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnTime.getUTCDate()).padStart(2, "0");
  const suffix = crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()
    .slice(0, 4);
  return `SUP-${y}${m}${d}-${suffix}`;
}

async function forwardToWebhookIfConfigured(doc) {
  const hookUrl = String(process.env.CONTACT_WEBHOOK_URL || "").trim();
  if (!hookUrl || !/^https?:\/\//i.test(hookUrl)) return false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    await fetch(hookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: SUPPORT_INBOX_EMAIL,
        subject: `[VoltCore ${doc.ticketCode}] ${doc.topicLabel} — ${doc.fullName}`,
        ticketCode: doc.ticketCode,
        fullName: doc.fullName,
        email: doc.email,
        phone: doc.phone,
        topic: doc.topic,
        topicLabel: doc.topicLabel,
        orderCode: doc.orderCode || "",
        message: doc.message,
        createdAt: doc.createdAt,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return true;
  } catch {
    return false;
  }
}

/**
 * POST /api/contact
 * Tiếp nhận phản hồi & yêu cầu hỗ trợ kỹ thuật từ khách hàng,
 * định tuyến về hộp thư quản trị VoltCoreSupport@gmail.com và lưu vào MongoDB.
 */
contactRouter.post("/", contactSubmitLimiter, async (req, res, next) => {
  try {
    const body = stripMongoOperators({ ...(req.body ?? {}) });

    const fullName = sanitizePlainText(body.fullName, 100);
    const email = sanitizePlainText(body.email, 254).toLowerCase();
    const rawPhone = sanitizePlainText(body.phone, 24);
    const normalizedPhone = rawPhone.replace(/[\s.\-()]/g, "");
    const rawTopic = sanitizePlainText(body.topic, 40);
    const topic = CONTACT_TOPICS.includes(rawTopic) ? rawTopic : "consulting";
    const orderCode = sanitizePlainText(body.orderCode, 40).toUpperCase();
    const message = sanitizePlainText(body.message, 3000);
    const locale = body.locale === "en" ? "en" : "vi";

    if (fullName.length < 2) {
      return next(
        ApiError.badRequest(
          locale === "en"
            ? "Please enter your full name (at least 2 characters)."
            : "Vui lòng nhập họ và tên hợp lệ (tối thiểu 2 ký tự)."
        )
      );
    }

    if (!EMAIL_RE.test(email)) {
      return next(
        ApiError.badRequest(
          locale === "en"
            ? "Please enter a valid email address."
            : "Địa chỉ email không hợp lệ."
        )
      );
    }

    if (!VN_PHONE_RE.test(normalizedPhone)) {
      return next(
        ApiError.badRequest(
          locale === "en"
            ? "Please enter a valid Vietnam phone number (e.g., 0912345678 or +84912345678)."
            : "Số điện thoại chưa đúng định dạng Việt Nam (ví dụ: 0912345678 hoặc +84912345678)."
        )
      );
    }

    if (message.length < 10) {
      return next(
        ApiError.badRequest(
          locale === "en"
            ? "Please describe your request in at least 10 characters."
            : "Vui lòng mô tả nội dung yêu cầu tối thiểu 10 ký tự để kỹ sư nắm rõ."
        )
      );
    }

    if (mongoose.connection.readyState !== 1) {
      return next(
        ApiError.internal(
          locale === "en"
            ? "Database connection is temporarily unavailable. Please email VoltCoreSupport@gmail.com."
            : "Kết nối cơ sở dữ liệu tạm gián đoạn. Vui lòng gửi trực tiếp tới VoltCoreSupport@gmail.com."
        )
      );
    }

    let ticketCode = buildTicketCode();
    for (let attempt = 0; attempt < 4; attempt++) {
      const exists = await ContactMessage.exists({ ticketCode });
      if (!exists) break;
      ticketCode = buildTicketCode();
    }

    const userId =
      req.session?.userId && mongoose.Types.ObjectId.isValid(req.session.userId)
        ? req.session.userId
        : null;

    const created = await ContactMessage.create({
      ticketCode,
      fullName,
      email,
      phone: normalizedPhone,
      topic,
      topicLabel: TOPIC_LABELS[topic] || TOPIC_LABELS.consulting,
      orderCode,
      message,
      recipientEmail: SUPPORT_INBOX_EMAIL,
      userId,
      locale,
      status: "new",
    });

    // Gửi bất đồng bộ tới webhook email nếu có cấu hình (không chặn phản hồi người dùng)
    void forwardToWebhookIfConfigured(created);

    res.status(201).json({
      success: true,
      ticketCode: created.ticketCode,
      recipientEmail: SUPPORT_INBOX_EMAIL,
      createdAt: created.createdAt,
      topic: created.topic,
      topicLabel: created.topicLabel,
    });
  } catch (err) {
    next(err);
  }
});

export default contactRouter;
