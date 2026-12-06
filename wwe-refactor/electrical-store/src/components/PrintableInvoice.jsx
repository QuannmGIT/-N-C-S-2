import { createPortal } from "react-dom";
import logo from "/assets/brand/logo.svg";
import { vnd, numberToVietnameseCurrencyWords } from "../lib/format.js";
import { useLanguage } from "../lib/i18n.jsx";
import "../styles/invoice-print.css";

function formatDateTimeVi(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPaymentMethodLabel(method, isEn) {
  if (method === "BANK_TRANSFER") {
    return isEn
      ? "Bank Transfer (VietQR Napas 247)"
      : "Chuyển khoản ngân hàng (VietQR 24/7)";
  }
  if (method === "MOMO") {
    return isEn ? "MoMo E-Wallet" : "Ví điện tử MoMo";
  }
  return isEn
    ? "Cash on Delivery (COD)"
    : "Thanh toán tiền mặt khi nhận hàng (COD)";
}

function getOrderStatusLabel(status, isEn) {
  const mapVi = {
    PENDING: "Chờ xử lý",
    CONFIRMED: "Đã xác nhận",
    SHIPPING: "Đang giao hàng",
    COMPLETED: "Hoàn tất",
    CANCELLED: "Đã hủy",
  };
  const mapEn = {
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    SHIPPING: "Shipping",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return (isEn ? mapEn[status] : mapVi[status]) || status || "—";
}

export default function PrintableInvoice({
  order,
  isPaid,
  bankConfig,
  qrImageUrl,
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  if (!order || typeof document === "undefined") return null;

  const isCancelled = order.status === "CANCELLED";
  const shipping = order.shipping || {};
  const fullAddress = [
    shipping.street,
    shipping.ward,
    shipping.district,
    shipping.province,
  ]
    .filter(Boolean)
    .join(", ");

  const paidAtValue =
    order.paymentInfo?.paidAt || (isPaid ? order.updatedAt || new Date() : null);
  const paidAmount = isPaid
    ? Number(order.paymentInfo?.paidAmount || order.totalAmount || 0)
    : 0;
  const remainingAmount = isCancelled
    ? 0
    : Math.max(0, Number(order.totalAmount || 0) - paidAmount);

  const invoiceUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/invoice/${order.orderCode}`
      : `https://voltcore.hanabi.id.vn/invoice/${order.orderCode}`;

  return createPortal(
    <div id="vc-printable-invoice-portal" aria-hidden="true">
      <div className="vc-print-sheet">
        {/* 1. HEADER ĐƠN VỊ BÁN HÀNG & TIÊU ĐỀ HÓA ĐƠN */}
        <header className="vc-print-header">
          <div className="vc-print-brand">
            <div className="vc-print-logo-box">
              <img src={logo} alt="VoltCore Logo" />
            </div>
            <div>
              <h1 className="vc-print-company-name">VOLTCORE ELECTRONICS</h1>
              <p className="vc-print-company-sub">
                {isEn
                  ? "Electronic Components, Microcontrollers, IoT & Test Instruments"
                  : "Linh kiện Điện tử · Vi điều khiển · IoT & Thiết bị Đo kiểm"}
              </p>
              <div className="vc-print-company-meta">
                <div>
                  Website: <strong>voltcore.hanabi.id.vn</strong> · Hotline:{" "}
                  <strong>0702 342 997</strong>
                </div>
                <div>
                  Email hỗ trợ &amp; bảo hành:{" "}
                  <strong>VoltCoreSupport@gmail.com</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="vc-print-doc-box">
            <h2 className="vc-print-doc-title">
              {isEn ? "SALES INVOICE" : "HÓA ĐƠN BÁN HÀNG"}
            </h2>
            <div className="vc-print-doc-subtitle">
              {isEn
                ? "Electronic Invoice & 12-Month Warranty Receipt"
                : "Kiêm Phiếu Xuất Kho & Bảo Hành Điện Tử"}
            </div>
            <div className="vc-print-code-pill">{order.orderCode}</div>
            <div className="vc-print-doc-date">
              {isEn ? "Issued at: " : "Ngày lập đơn: "}
              <strong>{formatDateTimeVi(order.createdAt)}</strong>
            </div>
          </div>
        </header>

        {/* 2. KHỐI THÔNG TIN KHÁCH HÀNG & THÔNG TIN THANH TOÁN */}
        <section className="vc-print-info-grid">
          <div className="vc-print-panel">
            <h3 className="vc-print-panel-title">
              {isEn
                ? "Customer & Shipping Details"
                : "Thông tin khách hàng & Giao nhận"}
            </h3>
            <div className="vc-print-kv">
              <span className="vc-print-kv-label">
                {isEn ? "Recipient:" : "Người nhận:"}
              </span>
              <span className="vc-print-kv-val">
                <strong>{shipping.fullName || "—"}</strong>
              </span>
            </div>
            <div className="vc-print-kv">
              <span className="vc-print-kv-label">
                {isEn ? "Phone:" : "Số điện thoại:"}
              </span>
              <span className="vc-print-kv-val">
                <strong>{shipping.phone || "—"}</strong>
              </span>
            </div>
            {shipping.email && (
              <div className="vc-print-kv">
                <span className="vc-print-kv-label">Email:</span>
                <span className="vc-print-kv-val">{shipping.email}</span>
              </div>
            )}
            <div className="vc-print-kv">
              <span className="vc-print-kv-label">
                {isEn ? "Address:" : "Địa chỉ giao:"}
              </span>
              <span className="vc-print-kv-val">{fullAddress || "—"}</span>
            </div>
            {shipping.note && (
              <div className="vc-print-kv">
                <span className="vc-print-kv-label">
                  {isEn ? "Order note:" : "Ghi chú:"}
                </span>
                <span className="vc-print-kv-val">{shipping.note}</span>
              </div>
            )}
          </div>

          <div className="vc-print-panel">
            <h3 className="vc-print-panel-title">
              {isEn
                ? "Payment & Reconciliation"
                : "Thông tin thanh toán & Đối soát"}
            </h3>
            <div className="vc-print-kv">
              <span className="vc-print-kv-label">
                {isEn ? "Method:" : "Phương thức:"}
              </span>
              <span className="vc-print-kv-val">
                {getPaymentMethodLabel(order.paymentMethod, isEn)}
              </span>
            </div>
            <div className="vc-print-kv">
              <span className="vc-print-kv-label">
                {isEn ? "Payment:" : "Trạng thái TT:"}
              </span>
              <span className="vc-print-kv-val">
                {isCancelled ? (
                  <span className="vc-print-status-badge is-cancelled">
                    {isEn ? "CANCELLED" : "ĐÃ HỦY ĐƠN"}
                  </span>
                ) : isPaid ? (
                  <span className="vc-print-status-badge is-paid">
                    {isEn ? "PAID IN FULL" : "ĐÃ THANH TOÁN (PAID)"}
                  </span>
                ) : (
                  <span className="vc-print-status-badge is-unpaid">
                    {order.paymentMethod === "COD"
                      ? isEn
                        ? "UNPAID — COLLECT ON DELIVERY"
                        : "CHƯA THANH TOÁN — THU HỘ COD"
                      : isEn
                        ? "UNPAID — AWAITING TRANSFER"
                        : "CHƯA THANH TOÁN"}
                  </span>
                )}
              </span>
            </div>
            {isPaid && paidAtValue && (
              <div className="vc-print-kv">
                <span className="vc-print-kv-label">
                  {isEn ? "Paid at:" : "Thời điểm TT:"}
                </span>
                <span className="vc-print-kv-val">
                  {formatDateTimeVi(paidAtValue)}
                </span>
              </div>
            )}
            {isPaid && order.paymentInfo?.transactionId && (
              <div className="vc-print-kv">
                <span className="vc-print-kv-label">
                  {isEn ? "Ref ID:" : "Mã giao dịch:"}
                </span>
                <span className="vc-print-kv-val">
                  <strong>{order.paymentInfo.transactionId}</strong>
                  {order.paymentInfo.gateway
                    ? ` (${order.paymentInfo.gateway})`
                    : ""}
                </span>
              </div>
            )}
            <div className="vc-print-kv">
              <span className="vc-print-kv-label">
                {isEn ? "Order status:" : "Tiến độ đơn:"}
              </span>
              <span className="vc-print-kv-val">
                {getOrderStatusLabel(order.status, isEn)}
              </span>
            </div>
          </div>
        </section>

        {/* 3. BẢNG KÊ CHI TIẾT LINH KIỆN MUA */}
        <table className="vc-print-table">
          <thead>
            <tr>
              <th className="vc-print-col-center" style={{ width: "38px" }}>
                STT
              </th>
              <th style={{ textAlign: "left" }}>
                {isEn
                  ? "Component Name & Brand"
                  : "Tên linh kiện điện tử & Thương hiệu"}
              </th>
              <th className="vc-print-col-center" style={{ width: "52px" }}>
                {isEn ? "Unit" : "ĐVT"}
              </th>
              <th className="vc-print-col-center" style={{ width: "46px" }}>
                {isEn ? "Qty" : "SL"}
              </th>
              <th className="vc-print-col-right" style={{ width: "105px" }}>
                {isEn ? "Unit Price" : "Đơn giá"}
              </th>
              <th className="vc-print-col-right" style={{ width: "115px" }}>
                {isEn ? "Line Total" : "Thành tiền"}
              </th>
            </tr>
          </thead>
          <tbody>
            {(order.items || []).map((item, idx) => {
              const qty = Number(item.quantity || 1);
              const price = Number(item.price || 0);
              const subParts = [];
              if (item.brand) {
                subParts.push(
                  `${isEn ? "Brand" : "Hãng"}: ${item.brand}`
                );
              }
              if (item.code || item.slug) {
                subParts.push(`SKU: ${item.code || item.slug}`);
              }

              return (
                <tr key={item.slug || idx}>
                  <td className="vc-print-col-center">{idx + 1}</td>
                  <td>
                    <div className="vc-print-item-name">{item.name}</div>
                    {subParts.length > 0 && (
                      <div className="vc-print-item-sub">
                        {subParts.join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="vc-print-col-center">
                    {isEn ? "Pcs" : "Cái"}
                  </td>
                  <td className="vc-print-col-center">
                    <strong>{qty}</strong>
                  </td>
                  <td className="vc-print-col-right">{vnd(price)}</td>
                  <td className="vc-print-col-right">
                    <strong>{vnd(price * qty)}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* 4. TỔNG HỢP THANH TOÁN & SỐ TIỀN VIẾT BẰNG CHỮ */}
        <section className="vc-print-summary-wrap">
          <div className="vc-print-left-notes">
            <div className="vc-print-words-box">
              <div className="vc-print-words-label">
                {isEn
                  ? "Total amount in Vietnamese words:"
                  : "Số tiền thanh toán viết bằng chữ:"}
              </div>
              <div className="vc-print-words-text">
                {numberToVietnameseCurrencyWords(order.totalAmount)}
              </div>
            </div>

            {!isPaid && !isCancelled && qrImageUrl && (
              <div className="vc-print-unpaid-qr-box">
                <img src={qrImageUrl} alt="VietQR" />
                <div>
                  <div style={{ fontWeight: 700, color: "#0f172a" }}>
                    {isEn
                      ? "Scan VietQR to pay online:"
                      : "Quét mã VietQR để chuyển khoản nhanh:"}
                  </div>
                  <div>
                    {bankConfig?.bankName || "MB Bank"} · STK:{" "}
                    <strong>{bankConfig?.accountNo || "33669917012007"}</strong>
                  </div>
                  <div>
                    {isEn ? "Account:" : "Chủ TK:"}{" "}
                    <strong>{bankConfig?.accountName || "NGO MINH QUAN"}</strong>
                  </div>
                  <div>
                    {isEn ? "Transfer memo:" : "Nội dung CK:"}{" "}
                    <strong>{order.orderCode}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="vc-print-totals-box">
            <div className="vc-print-total-row">
              <span>{isEn ? "Total quantity:" : "Tổng số lượng:"}</span>
              <span className="val">
                {order.itemCount}{" "}
                {isEn ? "items" : "sản phẩm"}
              </span>
            </div>
            <div className="vc-print-total-row">
              <span>{isEn ? "Subtotal:" : "Tạm tính tiền hàng:"}</span>
              <span className="val">{vnd(order.subtotal)}</span>
            </div>
            <div className="vc-print-total-row">
              <span>{isEn ? "Shipping fee:" : "Phí vận chuyển:"}</span>
              <span className="val">
                {Number(order.shippingFee || 0) === 0
                  ? isEn
                    ? "0₫ (Free)"
                    : "0₫ (Miễn phí)"
                  : vnd(order.shippingFee)}
              </span>
            </div>
            {Number(order.discount || 0) > 0 && (
              <div className="vc-print-total-row">
                <span>{isEn ? "Discount:" : "Chiết khấu / Giảm giá:"}</span>
                <span className="val">-{vnd(order.discount)}</span>
              </div>
            )}
            <div className="vc-print-total-row is-grand">
              <span>{isEn ? "GRAND TOTAL:" : "TỔNG THANH TOÁN:"}</span>
              <span className="val">{vnd(order.totalAmount)}</span>
            </div>
            <div className="vc-print-total-row is-balance">
              <span>
                {isPaid
                  ? isEn
                    ? "Amount paid:"
                    : "Đã thanh toán:"
                  : isEn
                    ? "Amount due:"
                    : "Còn phải thanh toán:"}
              </span>
              <span className="val">
                {isPaid
                  ? `${vnd(paidAmount)} (${isEn ? "Due: 0₫" : "Còn thu: 0₫"})`
                  : vnd(remainingAmount)}
              </span>
            </div>
          </div>
        </section>

        {/* 5. CHÍNH SÁCH BẢO HÀNH ĐIỆN TỬ & CHỮ KÝ XÁC NHẬN */}
        <section className="vc-print-warranty-box">
          <div className="vc-print-warranty-title">
            {isEn
              ? "12-Month Official Electronic Warranty Terms"
              : "Điều khoản Bảo hành Điện tử Chính hãng 12 Tháng"}
          </div>
          <ul className="vc-print-warranty-list">
            <li>
              {isEn ? (
                <>
                  Electronic warranty is activated automatically under invoice
                  code <strong>{order.orderCode}</strong> for 12 months from the
                  issue date for manufacturer hardware defects.
                </>
              ) : (
                <>
                  Bảo hành điện tử 12 tháng kể từ ngày lập hóa đơn được kích
                  hoạt tự động theo mã đơn hàng <strong>{order.orderCode}</strong>{" "}
                  đối với các lỗi kỹ thuật từ nhà sản xuất.
                </>
              )}
            </li>
            <li>
              {isEn
                ? "1-for-1 replacement within the first 7 days for DOA (Dead-on-Arrival) modules; physical burn, reverse polarity, or over-voltage damage is excluded."
                : "Hỗ trợ đổi mới 1-1 trong 7 ngày đầu nếu linh kiện lỗi phần cứng ban đầu (DOA); không áp dụng cho trường hợp cháy nổ IC, cấp ngược nguồn hoặc quá áp."}
            </li>
          </ul>
        </section>

        <section className="vc-print-signatures">
          <div>
            <div className="vc-print-sig-role">
              {isEn ? "Customer / Recipient" : "Người mua / Nhận hàng"}
            </div>
            <div className="vc-print-sig-hint">
              {isEn
                ? "(Sign & print full name upon inspection)"
                : "(Kiểm tra hàng, ký và ghi rõ họ tên)"}
            </div>
            <div className="vc-print-sig-space" />
            <div className="vc-print-sig-name">{shipping.fullName || ""}</div>
          </div>

          <div>
            <div className="vc-print-sig-role">
              {isEn
                ? "VoltCore Electronics Representative"
                : "Đại diện VoltCore Electronics"}
            </div>
            <div className="vc-print-sig-hint">
              {isEn
                ? "(System-verified electronic invoice)"
                : "(Xác nhận tự động bởi hệ thống hóa đơn điện tử)"}
            </div>
            <div className="vc-print-sig-space">
              {isCancelled ? (
                <div className="vc-print-stamp is-pending">
                  <div className="vc-print-stamp-main">ĐƠN ĐÃ HỦY</div>
                  <div className="vc-print-stamp-sub">{order.orderCode}</div>
                </div>
              ) : isPaid ? (
                <div className="vc-print-stamp">
                  <div className="vc-print-stamp-main">
                    ✓ ĐÃ THANH TOÁN (PAID)
                  </div>
                  <div className="vc-print-stamp-sub">
                    VOLTCORE VERIFIED · {formatDateTimeVi(paidAtValue)}
                  </div>
                </div>
              ) : (
                <div className="vc-print-stamp is-pending">
                  <div className="vc-print-stamp-main">
                    {order.paymentMethod === "COD"
                      ? "THU HỘ KHI GIAO (COD)"
                      : "CHỜ XÁC NHẬN THANH TOÁN"}
                  </div>
                  <div className="vc-print-stamp-sub">
                    CẦN THU: {vnd(remainingAmount)}
                  </div>
                </div>
              )}
            </div>
            <div className="vc-print-sig-name">VoltCore Lab &amp; Fulfillment</div>
          </div>
        </section>

        {/* 6. FOOTER CHỨNG TỪ */}
        <footer className="vc-print-footer">
          <span>
            {isEn ? "Online verification: " : "Tra cứu hóa đơn trực tuyến: "}
            {invoiceUrl}
          </span>
          <span>
            {isEn ? "Printed at: " : "Thời điểm in phiếu: "}
            {formatDateTimeVi(new Date())}
          </span>
        </footer>
      </div>
    </div>,
    document.body
  );
}
