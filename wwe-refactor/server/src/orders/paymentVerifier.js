import Order from "../models/Order.js";
import PaymentSetting from "../models/PaymentSetting.js";

export const DEFAULT_BANK_CONFIG = {
  bankId: "MB",
  bankName: "MB Bank (Quân Đội)",
  bankBin: "970422",
  accountNo: "33669917012007",
  accountName: "NGO MINH QUAN",
  template: "compact2",
};

// Bộ nhớ đệm ngắn (3 giây) để tránh vượt giới hạn Rate Limit của SePay khi nhiều tab cùng quét
let txCache = {
  key: "",
  fetchedAt: 0,
  transactions: [],
};

/**
 * Chuẩn hóa chuỗi nội dung chuyển khoản (loại bỏ dấu gạch ngang, khoảng trắng, ký tự đặc biệt)
 * vì nhiều ngân hàng tự xóa dấu '-' trong mã VC-20261126-8974 -> VC202611268974 hoặc VC 20261126 8974
 */
export function normalizeTransferText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
}

export function matchesOrderCode(content, orderCode) {
  const normCode = normalizeTransferText(orderCode);
  if (!normCode) return false;
  const normContent = normalizeTransferText(content);
  return normContent.includes(normCode);
}

/**
 * Đọc cấu hình cổng thanh toán từ MongoDB kết hợp fallback từ biến môi trường (.env)
 */
export async function getEffectivePaymentConfig() {
  let doc = null;
  try {
    doc = await PaymentSetting.findOne({ key: "default" }).lean();
  } catch {
    // Fallback nếu DB chưa sẵn sàng
  }

  const sepayApiToken =
    (doc?.sepayApiToken && doc.sepayApiToken.trim()) ||
    (process.env.SEPAY_API_TOKEN && process.env.SEPAY_API_TOKEN.trim()) ||
    "";
  const webhookSecret =
    (doc?.webhookSecret && doc.webhookSecret.trim()) ||
    (process.env.PAYMENT_WEBHOOK_SECRET && process.env.PAYMENT_WEBHOOK_SECRET.trim()) ||
    "";

  const provider = doc?.provider === "webhook_only" ? "webhook_only" : "sepay";
  const hasActivePollingGateway = Boolean(provider === "sepay" && sepayApiToken);

  return {
    enabled: doc?.enabled !== undefined ? Boolean(doc.enabled) : true,
    provider,
    bankId: doc?.bankId || process.env.VIETQR_BANK_ID || DEFAULT_BANK_CONFIG.bankId,
    bankName: doc?.bankName || DEFAULT_BANK_CONFIG.bankName,
    bankBin: doc?.bankBin || process.env.VIETQR_BANK_BIN || DEFAULT_BANK_CONFIG.bankBin,
    accountNo: doc?.accountNo || process.env.VIETQR_ACCOUNT_NO || DEFAULT_BANK_CONFIG.accountNo,
    accountName:
      doc?.accountName || process.env.VIETQR_ACCOUNT_NAME || DEFAULT_BANK_CONFIG.accountName,
    template: DEFAULT_BANK_CONFIG.template,
    sepayApiToken,
    webhookSecret,
    hasActivePollingGateway,
  };
}

/**
 * Đọc danh sách giao dịch từ SePay API (https://my.sepay.vn/userapi/transactions/list)
 */
async function fetchSepayTransactions(token, accountNo) {
  const url = new URL("https://my.sepay.vn/userapi/transactions/list");
  url.searchParams.set("limit", "40");
  if (accountNo) {
    url.searchParams.set("account_number", String(accountNo).trim());
  }

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`SePay API phản hồi mã lỗi ${res.status}`);
  }

  const json = await res.json();
  const list = Array.isArray(json?.transactions) ? json.transactions : [];

  return list
    .map((tx) => ({
      gateway: "SePay",
      transactionId: String(tx.id || tx.reference_number || ""),
      amount: Number(tx.amount_in ?? tx.transferAmount ?? 0) || 0,
      content: String(tx.transaction_content || tx.content || tx.code || ""),
      when: tx.transaction_date || null,
    }))
    .filter((tx) => tx.amount > 0);
}

/**
 * Tải danh sách giao dịch ngân hàng mới nhất từ SePay theo cấu hình hiện hành (có cache 3 giây)
 */
export async function fetchRecentBankTransactions({ bypassCache = false } = {}) {
  const cfg = await getEffectivePaymentConfig();
  if (!cfg.enabled) {
    return { transactions: [], gateway: "disabled", configured: false };
  }

  if (cfg.provider !== "sepay" || !cfg.sepayApiToken) {
    return { transactions: [], gateway: "webhook", configured: false };
  }

  const cacheKey = `${cfg.provider}:${cfg.accountNo}:${Boolean(cfg.sepayApiToken)}`;
  const now = Date.now();
  if (!bypassCache && txCache.key === cacheKey && now - txCache.fetchedAt < 3000) {
    return {
      transactions: txCache.transactions,
      gateway: "SePay",
      configured: true,
    };
  }

  const transactions = await fetchSepayTransactions(cfg.sepayApiToken, cfg.accountNo);

  txCache = {
    key: cacheKey,
    fetchedAt: now,
    transactions,
  };

  return { transactions, gateway: "SePay", configured: true };
}

/**
 * Gạch nợ tự động một đơn hàng khi tìm thấy giao dịch khớp mã đơn & số tiền
 */
export async function markOrderPaidAutomatically(orderDoc, tx) {
  if (!orderDoc || orderDoc.paymentStatus === "PAID") {
    return orderDoc;
  }

  // Chống trùng lặp mã giao dịch ngân hàng trên đơn hàng khác
  if (tx.transactionId) {
    const duplicate = await Order.findOne({
      _id: { $ne: orderDoc._id },
      "paymentInfo.transactionId": String(tx.transactionId),
    })
      .select("_id orderCode")
      .lean();
    if (duplicate) {
      return null;
    }
  }

  orderDoc.paymentStatus = "PAID";
  if (orderDoc.status === "PENDING") {
    orderDoc.status = "CONFIRMED";
  }
  orderDoc.paymentInfo = {
    gateway: tx.gateway || "AutoVietQR",
    transactionId: String(tx.transactionId || ""),
    paidAmount: Number(tx.amount) || orderDoc.totalAmount,
    paidAt: new Date(),
    rawContent: String(tx.content || "").slice(0, 300),
  };
  orderDoc.statusHistory.push({
    status: "PAID",
    changedAt: new Date(),
    note: `Hệ thống tự động xác nhận chuyển khoản qua ${tx.gateway || "Ngân hàng"} (Mã GD: ${tx.transactionId || "N/A"} · Số tiền: ${Number(tx.amount || orderDoc.totalAmount).toLocaleString("vi-VN")}đ)`,
  });

  await orderDoc.save();
  return orderDoc;
}

/**
 * Kiểm tra thanh toán tự động cho một đơn hàng cụ thể (được gọi mỗi 3 giây từ trang Hóa đơn)
 */
export async function verifyOrderPaymentByCode(orderCode) {
  const order = await Order.findOne({ orderCode });
  if (!order) return { found: false };

  if (order.paymentStatus === "PAID") {
    return {
      found: true,
      paid: true,
      order: order.toObject(),
      gatewayConfigured: true,
    };
  }

  if (order.status === "CANCELLED") {
    return {
      found: true,
      paid: false,
      order: order.toObject(),
      gatewayConfigured: false,
    };
  }

  try {
    const { transactions, configured, gateway } = await fetchRecentBankTransactions();
    if (configured && transactions.length > 0) {
      const matchedTx = transactions.find(
        (tx) =>
          Number(tx.amount) >= Number(order.totalAmount) &&
          matchesOrderCode(tx.content, order.orderCode)
      );

      if (matchedTx) {
        const updated = await markOrderPaidAutomatically(order, matchedTx);
        if (updated) {
          return {
            found: true,
            paid: true,
            justPaid: true,
            gateway,
            order: updated.toObject(),
            gatewayConfigured: true,
          };
        }
      }
    }

    return {
      found: true,
      paid: false,
      gateway,
      order: order.toObject(),
      gatewayConfigured: configured,
    };
  } catch (err) {
    return {
      found: true,
      paid: false,
      order: order.toObject(),
      gatewayConfigured: true,
      checkWarning: err?.message || "Không thể kết nối cổng đối soát tự động",
    };
  }
}

/**
 * Xử lý dữ liệu Webhook đẩy về từ SePay
 */
export async function processIncomingPaymentWebhook(payload) {
  const incomingList = [];

  // Định dạng chuẩn của SePay Webhook: { id, gateway, content, transferType, transferAmount, referenceCode }
  if (payload && (payload.transferAmount !== undefined || payload.content !== undefined)) {
    if (!payload.transferType || String(payload.transferType).toLowerCase() === "in") {
      incomingList.push({
        gateway: payload.gateway ? `SePay (${payload.gateway})` : "SePay Webhook",
        transactionId: String(payload.id || payload.referenceCode || ""),
        amount: Number(payload.transferAmount ?? payload.amount ?? 0) || 0,
        content: String(payload.content || payload.description || payload.code || ""),
      });
    }
  } else if (payload && typeof payload === "object") {
    incomingList.push({
      gateway: payload.gateway ? `SePay (${payload.gateway})` : "SePay Webhook",
      transactionId: String(payload.transactionId || payload.id || ""),
      amount: Number(payload.amount ?? payload.value ?? 0) || 0,
      content: String(payload.orderCode || payload.content || payload.description || ""),
    });
  }

  const validTxs = incomingList.filter((t) => t.amount > 0 && t.content);
  if (validTxs.length === 0) {
    return { matchedCount: 0, matchedOrders: [] };
  }

  const unpaidOrders = await Order.find({
    paymentStatus: "UNPAID",
    status: { $ne: "CANCELLED" },
  });

  const matchedOrders = [];
  for (const tx of validTxs) {
    const targetOrder = unpaidOrders.find(
      (ord) =>
        ord.paymentStatus === "UNPAID" &&
        Number(tx.amount) >= Number(ord.totalAmount) &&
        matchesOrderCode(tx.content, ord.orderCode)
    );
    if (targetOrder) {
      const updated = await markOrderPaidAutomatically(targetOrder, tx);
      if (updated) {
        matchedOrders.push(updated.orderCode);
      }
    }
  }

  return {
    matchedCount: matchedOrders.length,
    matchedOrders,
  };
}
