import { Router } from "express";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { ApiError } from "../handler/error.js";
import fixedWindowLimiter from "../handler/rate-limit.js";
import { PRODUCTS, resolveSeedCostPrice } from "../database/seed.js";
import {
  DEFAULT_BANK_CONFIG,
  getEffectivePaymentConfig,
  verifyOrderPaymentByCode,
  processIncomingPaymentWebhook,
} from "./paymentVerifier.js";

const orderRouter = Router();

const createOrderLimiter = fixedWindowLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: "Bạn tạo đơn hàng quá nhanh, vui lòng thử lại sau ít phút.",
});

// Thông tin tài khoản ngân hàng thụ hưởng mặc định của VoltCore
export const STORE_BANK_CONFIG = DEFAULT_BANK_CONFIG;

/**
 * 1. POST /api/orders
 * Tạo đơn hàng mới từ giỏ hàng (BẢO MẬT: Luôn lấy giá bán chuẩn từ Database, chống sửa giá từ phía client)
 */
orderRouter.post("/", createOrderLimiter, async (req, res, next) => {
  try {
    const { items, shipping, paymentMethod = "BANK_TRANSFER" } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return next(ApiError.badRequest("Giỏ hàng của bạn không hợp lệ"));
    }

    if (!shipping || !shipping.fullName || !shipping.phone || !shipping.street) {
      return next(
        ApiError.badRequest("Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng")
      );
    }

    // Tra cứu giá bán & giá gốc trực tiếp từ MongoDB (tuyệt đối KHÔNG tin giá từ req.body)
    const itemSlugs = items
      .map((i) => String(i.slug || i.id || "").trim())
      .filter(Boolean);
    const dbProducts = await Product.find({ slug: { $in: itemSlugs } })
      .select("_id slug name brand img costPrice price stock isDeleted")
      .lean()
      .catch(() => []);
    const dbProductMap = Object.fromEntries(dbProducts.map((p) => [p.slug, p]));

    let subtotal = 0;
    let itemCount = 0;
    const orderItems = [];

    for (const item of items) {
      const slug = String(item.slug || item.id || "").trim();
      const qty = Math.min(999, Math.max(1, parseInt(item.qty || item.quantity) || 1));
      const dbProd = dbProductMap[slug];
      const seedProd = PRODUCTS.find((p) => p.slug === slug);

      if (!dbProd && !seedProd) {
        return next(
          ApiError.badRequest(`Sản phẩm "${slug}" không tồn tại trên hệ thống`)
        );
      }
      if (dbProd && (dbProd.isDeleted || dbProd.stock < qty)) {
        return next(
          ApiError.badRequest(
            `Sản phẩm "${dbProd.name}" hiện không đủ số lượng tồn kho (còn ${Math.max(0, dbProd.stock || 0)} cái)`
          )
        );
      }

      const authoritativePrice = dbProd
        ? Number(dbProd.price)
        : Number(seedProd.price);
      const costPrice =
        dbProd && Number(dbProd.costPrice) > 0
          ? Number(dbProd.costPrice)
          : resolveSeedCostPrice(slug, authoritativePrice);

      subtotal += authoritativePrice * qty;
      itemCount += qty;

      orderItems.push({
        product: dbProd?._id || undefined,
        slug,
        name: dbProd?.name || seedProd?.name || String(item.name || slug),
        brand: dbProd?.brand || seedProd?.brand || "",
        image: dbProd?.img || seedProd?.img || item.image || item.img || "",
        costPrice,
        price: authoritativePrice,
        quantity: qty,
      });

      // Giảm tồn kho sản phẩm tương ứng
      if (dbProd) {
        await Product.updateOne(
          { _id: dbProd._id, stock: { $gte: qty } },
          { $inc: { stock: -qty } }
        ).catch(() => {});
      }
    }

    // Phí ship: 30.000đ, miễn phí ship cho đơn từ 500.000đ
    const shippingFee = subtotal >= 500000 ? 0 : 30000;
    const discount = 0;
    const totalAmount = subtotal + shippingFee - discount;

    // Sinh mã đơn hàng chuẩn format VC-YYYYMMDD-XXXX
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `VC-${ymd}-${rand}`;

    const bankCfg = await getEffectivePaymentConfig();

    const order = await Order.create({
      orderCode,
      user: req.session?.userId || null,
      shipping: {
        fullName: String(shipping.fullName).trim(),
        phone: String(shipping.phone).trim(),
        email: shipping.email ? String(shipping.email).trim() : "",
        province: shipping.province ? String(shipping.province).trim() : "Hồ Chí Minh",
        district: shipping.district ? String(shipping.district).trim() : "Quận 1",
        ward: shipping.ward ? String(shipping.ward).trim() : "",
        street: String(shipping.street).trim(),
        note: shipping.note ? String(shipping.note).trim() : "",
      },
      items: orderItems,
      itemCount,
      subtotal,
      shippingFee,
      discount,
      totalAmount,
      paymentMethod: paymentMethod === "COD" ? "COD" : "BANK_TRANSFER",
      paymentStatus: "UNPAID",
      status: "PENDING",
      statusHistory: [
        {
          status: "PENDING",
          changedAt: new Date(),
          note: "Đơn hàng đã được khởi tạo thành công",
        },
      ],
    });

    res.json({
      success: true,
      order,
      orderCode: order.orderCode,
      vietqrUrl: `https://img.vietqr.io/image/${bankCfg.bankId}-${bankCfg.accountNo}-${bankCfg.template}.png?amount=${order.totalAmount}&addInfo=${encodeURIComponent(order.orderCode)}&accountName=${encodeURIComponent(bankCfg.accountName)}`,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 2. POST /api/orders/vietqr/generate
 * Gọi API VietQR chính thức để tạo mã QR Base64 / EMVCo
 */
orderRouter.post("/vietqr/generate", async (req, res, next) => {
  try {
    const bankCfg = await getEffectivePaymentConfig();
    const { amount, orderCode, accountNo, accountName, bankBin } = req.body ?? {};

    const targetAccountNo = accountNo || bankCfg.accountNo;
    const targetAccountName = accountName || bankCfg.accountName;
    const targetBin = bankBin || bankCfg.bankBin;
    const targetAmount = Number(amount) || 0;
    const targetInfo = orderCode || "VOLTCORE";

    const directImageUrl = `https://img.vietqr.io/image/${bankCfg.bankId}-${targetAccountNo}-${bankCfg.template}.png?amount=${targetAmount}&addInfo=${encodeURIComponent(targetInfo)}&accountName=${encodeURIComponent(targetAccountName)}`;

    try {
      const response = await fetch("https://api.vietqr.io/v2/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          accountNo: targetAccountNo,
          accountName: targetAccountName,
          acqId: targetBin,
          amount: targetAmount,
          addInfo: targetInfo,
          format: "text",
          template: bankCfg.template,
        }),
      });

      const json = await response.json();
      if (json && json.data) {
        return res.json({
          success: true,
          qrDataURL: json.data.qrDataURL,
          qrCode: json.data.qrCode,
          directImageUrl,
        });
      }
    } catch {
      // Fallback sang directImageUrl nếu API VietQR bên ngoài chậm
    }

    res.json({
      success: true,
      directImageUrl,
      qrDataURL: directImageUrl,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 3. POST /api/orders/webhook/payment (và alias /webhook/sepay, /webhook/casso)
 * Nhận thông báo biến động số dư tức thì từ SePay / Casso / Google Apps Script
 */
async function handlePaymentWebhook(req, res, next) {
  try {
    const cfg = await getEffectivePaymentConfig();
    if (cfg.webhookSecret) {
      const authHeader = String(req.headers.authorization || "");
      const cassoToken = String(req.headers["secure-token"] || "");
      const customSecret = String(req.headers["x-webhook-secret"] || "");

      const provided =
        authHeader.replace(/^(Apikey|Bearer)\s+/i, "").trim() ||
        cassoToken.trim() ||
        customSecret.trim();

      if (provided !== cfg.webhookSecret) {
        return next(ApiError.unauthorized("Webhook secret không hợp lệ"));
      }
    }

    const result = await processIncomingPaymentWebhook(req.body ?? {});
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

orderRouter.post("/webhook/payment", handlePaymentWebhook);
orderRouter.post("/webhook/sepay", handlePaymentWebhook);
orderRouter.post("/webhook/casso", handlePaymentWebhook);

/**
 * 4. GET /api/orders/user/my-orders
 * Lấy lịch sử đơn hàng của người dùng đang đăng nhập
 */
orderRouter.get("/user/my-orders", async (req, res, next) => {
  try {
    if (!req.session?.userId) {
      return next(ApiError.unauthorized("Vui lòng đăng nhập để xem đơn hàng"));
    }

    const currentUser = await User.findById(req.session.userId)
      .select("email")
      .lean()
      .catch(() => null);

    const orClauses = [{ user: req.session.userId }];
    if (currentUser?.email) {
      const escapedEmail = String(currentUser.email)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      orClauses.push({ "shipping.email": new RegExp(`^${escapedEmail}$`, "i") });
    }

    const orders = await Order.find(
      orClauses.length > 1 ? { $or: orClauses } : { user: req.session.userId }
    )
      .sort({ createdAt: -1 })
      .lean();

    res.json(orders);
  } catch (err) {
    next(err);
  }
});

/**
 * 5. GET /api/orders/:orderCode/check-payment
 * Tự động đối soát giao dịch chuyển khoản MB Bank (SePay / Casso / Google Apps Script / DB)
 */
orderRouter.get("/:orderCode/check-payment", async (req, res, next) => {
  try {
    const result = await verifyOrderPaymentByCode(req.params.orderCode);
    if (!result.found) {
      return next(ApiError.notFound("Không tìm thấy đơn hàng với mã này"));
    }

    res.json({
      success: true,
      paid: Boolean(result.paid),
      justPaid: Boolean(result.justPaid),
      paymentStatus: result.order.paymentStatus,
      orderStatus: result.order.status,
      gateway: result.gateway || "",
      gatewayConfigured: Boolean(result.gatewayConfigured),
      checkWarning: result.checkWarning || null,
      checkedAt: new Date().toISOString(),
      order: result.order,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 6. GET /api/orders/:orderCode
 * Lấy chi tiết đơn hàng / hóa đơn thanh toán
 */
orderRouter.get("/:orderCode", async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderCode: req.params.orderCode }).lean();
    if (!order) {
      return next(ApiError.notFound("Không tìm thấy đơn hàng với mã này"));
    }

    const bankCfg = await getEffectivePaymentConfig();
    const vietqrUrl = `https://img.vietqr.io/image/${bankCfg.bankId}-${bankCfg.accountNo}-${bankCfg.template}.png?amount=${order.totalAmount}&addInfo=${encodeURIComponent(order.orderCode)}&accountName=${encodeURIComponent(bankCfg.accountName)}`;

    res.json({
      success: true,
      order,
      bankConfig: {
        bankId: bankCfg.bankId,
        bankName: bankCfg.bankName,
        bankBin: bankCfg.bankBin,
        accountNo: bankCfg.accountNo,
        accountName: bankCfg.accountName,
        template: bankCfg.template,
      },
      gatewayConfigured: bankCfg.hasActivePollingGateway,
      vietqrUrl,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * 7. POST /api/orders/:orderCode/pay
 * Đã khóa quyền tự bấm xác nhận của khách — chỉ Admin mới có quyền gạch nợ thủ công
 */
orderRouter.post("/:orderCode/pay", async (req, res, next) => {
  try {
    if (req.session?.role !== "admin") {
      return next(
        ApiError.forbidden(
          "Hệ thống sử dụng đối soát tự động 24/7. Không thể xác nhận thủ công từ phía khách hàng."
        )
      );
    }

    const order = await Order.findOne({ orderCode: req.params.orderCode });
    if (!order) {
      return next(ApiError.notFound("Không tìm thấy đơn hàng"));
    }

    order.paymentStatus = "PAID";
    order.status = "CONFIRMED";
    order.paymentInfo = {
      gateway: "Admin",
      transactionId: `ADMIN-${Date.now()}`,
      paidAmount: order.totalAmount,
      paidAt: new Date(),
      rawContent: "Admin gạch nợ thủ công",
    };
    order.statusHistory.push({
      status: "PAID",
      changedAt: new Date(),
      note: "Admin đã xác nhận thanh toán đơn hàng",
    });

    await order.save();

    res.json({
      success: true,
      order,
      message: "Admin xác nhận thanh toán đơn hàng thành công!",
    });
  } catch (err) {
    next(err);
  }
});

export default orderRouter;
