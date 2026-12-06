import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import PrintableInvoice from "../components/PrintableInvoice.jsx";
import { vnd } from "../lib/format.js";
import { api } from "../lib/api.js";
import { useTheme } from "../lib/theme.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";

const MONO = "'JetBrains Mono', monospace";

export default function PaymentInvoicePage() {
  const ready = usePageStylesheets([
    "/styles/variant/style.css",
    "/styles/shop-page.css",
  ]);

  const { orderCode } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDark } = useTheme();
  const autoPrintTriggeredRef = useRef(false);

  const [order, setOrder] = useState(null);
  const [bankConfig, setBankConfig] = useState(null);
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedKey, setCopiedKey] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // Trạng thái tự động đối soát thanh toán 24/7
  const [checkingNow, setCheckingNow] = useState(false);
  const [lastCheckedTime, setLastCheckedTime] = useState("");
  const [gatewayConfigured, setGatewayConfigured] = useState(false);

  const ui = {
    text: "var(--text)",
    heading: "var(--text-heading)",
    muted: "var(--text-muted)",
    accent: "var(--accent)",
    accentSoftBg: "var(--accent-soft)",
    accentBorder: "var(--accent-border)",
    cardBg: "var(--card-solid)",
    cardBorder: "var(--border)",
    cardShadow: "var(--shadow-card)",
    innerBg: "var(--input-bg)",
    innerBorder: "var(--border)",
    dividerSoft: "var(--border)",
    dividerItem: "var(--border2)",
    dividerDashed: "var(--border-dashed)",
    green: "var(--green)",
    paidText: "var(--status-ok)",
    paidBg: "var(--status-ok-bg)",
    paidBorder: "var(--status-ok)",
    amber: "var(--status-warn)",
    amberNoteText: "var(--status-warn-text)",
    amberNoteBg: "var(--status-warn-bg)",
    amberNoteBorder: "var(--status-warn-border)",
    autoBoxBg: "var(--accent-soft)",
    autoBoxBorder: "var(--accent-border)",
    autoSpinnerTrack: "var(--border-strong)",
    btnPrimaryBg: "var(--accent)",
    btnPrimaryText: "var(--accent-contrast)",
    btnSecondaryBg: "var(--subtle-bg)",
    btnSecondaryBorder: "var(--border-strong)",
    btnSecondaryText: "var(--text)",
    copyBtnBg: "var(--subtle-bg)",
    copyBtnText: "var(--text)",
    qrBorder: "var(--accent)",
    qrShadow: "var(--accent-shadow)",
    errorText: "var(--status-err)",
  };

  useEffect(() => {
    document.title = `Hóa đơn ${orderCode || ""} – VoltCore Electronics`;
  }, [orderCode]);

  // Tải chi tiết đơn hàng & cấu hình VietQR
  useEffect(() => {
    if (!orderCode) return;

    let cancelled = false;
    api(`/api/orders/${orderCode}`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setErrorMsg(res.data?.error || "Không tìm thấy hóa đơn đơn hàng");
          return;
        }

        const ord = res.data.order;
        setOrder(ord);
        setBankConfig(res.data.bankConfig);
        setGatewayConfigured(Boolean(res.data.gatewayConfigured));

        if (ord.paymentStatus === "PAID") {
          setPaymentSuccess(true);
        }

        // Tạo URL ảnh mã VietQR dự phòng ngay lập tức
        const directUrl =
          res.data.vietqrUrl ||
          `https://img.vietqr.io/image/MB-33669917012007-compact2.png?amount=${ord.totalAmount}&addInfo=${encodeURIComponent(ord.orderCode)}&accountName=NGO%20MINH%20QUAN`;
        setQrImageUrl(directUrl);

        // Gọi API VietQR để lấy mã QR chất lượng cao
        try {
          const qrRes = await api("/api/orders/vietqr/generate", {
            method: "POST",
            body: {
              amount: ord.totalAmount,
              orderCode: ord.orderCode,
            },
          });
          if (!cancelled && qrRes.ok && (qrRes.data?.qrDataURL || qrRes.data?.directImageUrl)) {
            setQrImageUrl(qrRes.data.qrDataURL || qrRes.data.directImageUrl);
          }
        } catch {
          // Fallback đã có directUrl
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err?.message || "Lỗi khi tải thông tin đơn hàng");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orderCode]);

  // Hàm gọi API kiểm tra biến động số dư tự động
  const runAutoPaymentCheck = useCallback(
    async (signal) => {
      if (!orderCode) return;
      try {
        setCheckingNow(true);
        const res = await api(`/api/orders/${orderCode}/check-payment`, undefined, signal);
        if (res.ok && res.data) {
          setLastCheckedTime(
            new Date().toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
          if (res.data.gatewayConfigured !== undefined) {
            setGatewayConfigured(Boolean(res.data.gatewayConfigured));
          }
          if (res.data.order) {
            setOrder(res.data.order);
          }
          if (res.data.paid || res.data.paymentStatus === "PAID") {
            setPaymentSuccess(true);
          }
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời trong chu kỳ quét tự động
      } finally {
        setCheckingNow(false);
      }
    },
    [orderCode]
  );

  // Chu kỳ tự động quét thanh toán mỗi 3 giây cho đến khi đơn được thanh toán hoặc bị hủy
  const isOrderSettled =
    paymentSuccess ||
    order?.paymentStatus === "PAID" ||
    order?.status === "CANCELLED";

  useEffect(() => {
    if (!orderCode || loading || !order || isOrderSettled) return;

    const controller = new AbortController();

    // Quét lần đầu sau 1.2 giây, sau đó lặp lại đều đặn mỗi 3 giây
    const initialTimer = setTimeout(() => {
      runAutoPaymentCheck(controller.signal);
    }, 1200);

    const intervalId = setInterval(() => {
      runAutoPaymentCheck(controller.signal);
    }, 3000);

    return () => {
      controller.abort();
      clearTimeout(initialTimer);
      clearInterval(intervalId);
    };
  }, [orderCode, loading, order, isOrderSettled, runAutoPaymentCheck]);

  // Sao chép nội dung vào Clipboard
  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Tải ảnh mã QR về máy
  const handleDownloadQR = () => {
    if (!qrImageUrl) return;
    const a = document.createElement("a");
    a.href = qrImageUrl;
    a.download = `VietQR_${orderCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const isPaid = Boolean(paymentSuccess || order?.paymentStatus === "PAID");

  // In hóa đơn chuẩn A4 (tự động đặt tên file gợi ý HoaDon_<ma_don>_VoltCore.pdf khi Save as PDF)
  const handlePrint = useCallback(() => {
    if (!order) return;
    const prevTitle = document.title;
    const safeCode = String(order.orderCode || orderCode || "Invoice").replace(/[^a-zA-Z0-9_-]/g, "_");
    document.title = `HoaDon_${safeCode}_VoltCore`;

    const restoreTitle = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restoreTitle);
    };
    window.addEventListener("afterprint", restoreTitle);
    window.print();
  }, [order, orderCode]);

  // Hỗ trợ mở trực tiếp /invoice/:orderCode?print=1 để tự động bật hộp thoại in
  useEffect(() => {
    if (!loading && order && searchParams.get("print") === "1" && !autoPrintTriggeredRef.current) {
      autoPrintTriggeredRef.current = true;
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("print");
      setSearchParams(nextParams, { replace: true });
      const timer = setTimeout(() => {
        handlePrint();
      }, 300);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [loading, order, searchParams, setSearchParams, handlePrint]);

  if (!ready) return null;

  return (
    <>
      <style>{`
        @keyframes vcAutoSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes vcPulseDot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.85); }
        }
      `}</style>

      <Navbar
        logo="icon"
        links={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/shop" },
          { label: "Blog", to: "/blog" },
          { label: "Contact", to: "/contact" },
        ]}
      />

      <main style={{ maxWidth: 1180, margin: "0 auto", padding: "120px 5% 80px", color: ui.text }}>
        {/* Breadcrumb */}
        <div style={{ fontFamily: MONO, fontSize: "0.78rem", color: ui.muted, marginBottom: 20 }}>
          <Link to="/" style={{ color: "inherit", textDecoration: "none" }}>Home</Link>
          <span style={{ margin: "0 8px", opacity: 0.5 }}>›</span>
          <Link to="/shop" style={{ color: "inherit", textDecoration: "none" }}>Shop</Link>
          <span style={{ margin: "0 8px", opacity: 0.5 }}>›</span>
          <span style={{ color: ui.accent, fontWeight: 600 }}>Hóa đơn thanh toán</span>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "80px 20px", fontFamily: MONO, color: ui.accent }}>
            <div style={{ fontSize: "2.5rem", marginBottom: 12 }}>⚡</div>
            <div>Đang tải dữ liệu hóa đơn &amp; tạo mã VietQR...</div>
          </div>
        ) : errorMsg || !order ? (
          <div
            style={{
              background: ui.cardBg,
              border: "1px solid var(--status-err)",
              boxShadow: ui.cardShadow,
              borderRadius: 14,
              padding: "48px 24px",
              textAlign: "center",
              maxWidth: 500,
              margin: "40px auto",
            }}
          >
            <div style={{ fontSize: "3rem", marginBottom: 12 }}>⚠️</div>
            <h2 style={{ fontFamily: MONO, fontSize: "1.2rem", color: ui.errorText, marginBottom: 12 }}>
              {errorMsg || "Không tìm thấy hóa đơn"}
            </h2>
            <Link
              to="/shop"
              style={{
                display: "inline-block",
                background: ui.btnPrimaryBg,
                color: ui.btnPrimaryText,
                padding: "10px 22px",
                borderRadius: 6,
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: "0.85rem",
                textDecoration: "none",
                marginTop: 10,
              }}
            >
              ← Quay lại cửa hàng
            </Link>
          </div>
        ) : (
          <div>
            {/* THANH THÔNG TIN ĐẦU HÓA ĐƠN */}
            <div
              style={{
                background: ui.cardBg,
                border: `1px solid ${ui.cardBorder}`,
                borderRadius: 14,
                padding: "20px 26px",
                marginBottom: 28,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 16,
                boxShadow: ui.cardShadow,
              }}
            >
              <div>
                <div style={{ fontSize: "0.74rem", fontFamily: MONO, color: ui.muted, marginBottom: 4 }}>
                  MÃ HÓA ĐƠN ĐIỆN TỬ
                </div>
                <div style={{ fontFamily: MONO, fontSize: "1.4rem", fontWeight: 800, color: ui.heading, letterSpacing: "0.03em" }}>
                  {order.orderCode}
                </div>
                <div style={{ fontSize: "0.75rem", color: ui.muted, marginTop: 4 }}>
                  Ngày tạo: {new Date(order.createdAt).toLocaleString("vi-VN")}
                </div>
              </div>

              {/* TRẠNG THÁI THANH TOÁN BADGE */}
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                {paymentSuccess || order.paymentStatus === "PAID" ? (
                  <div
                    style={{
                      background: ui.paidBg,
                      border: `2px solid ${ui.paidBorder}`,
                      borderRadius: 100,
                      padding: "8px 20px",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      color: ui.paidText,
                      fontFamily: MONO,
                      fontWeight: 800,
                      fontSize: "0.88rem",
                    }}
                  >
                    <span>✅</span>
                    <span>ĐÃ THANH TOÁN (PAID)</span>
                  </div>
                ) : (
                  <div
                    style={{
                      background: "var(--status-warn-bg)",
                      border: "2px solid var(--status-warn)",
                      borderRadius: 100,
                      padding: "8px 20px",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      color: ui.amber,
                      fontFamily: MONO,
                      fontWeight: 800,
                      fontSize: "0.88rem",
                    }}
                  >
                    <span
                      className="vc-loading-pulse"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: ui.amber,
                        display: "inline-block",
                        animation: "vcPulseDot 1.4s ease-in-out infinite",
                      }}
                    />
                    <span>ĐANG CHỜ CHUYỂN KHOẢN (AUTO-CHECK)</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePrint}
                  style={{
                    background: isPaid ? ui.btnPrimaryBg : ui.btnSecondaryBg,
                    border: `1px solid ${isPaid ? ui.btnPrimaryBg : ui.btnSecondaryBorder}`,
                    color: isPaid ? ui.btnPrimaryText : ui.btnSecondaryText,
                    padding: "9px 18px",
                    borderRadius: 8,
                    fontFamily: MONO,
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                  }}
                >
                  <span>🖨️</span> {isPaid ? "In hóa đơn / Xuất PDF" : "In phiếu tạm tính"}
                </button>
              </div>
            </div>

            {/* BỐ CỤC CHÍNH 2 CỘT */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))",
                gap: 28,
                alignItems: "start",
              }}
            >
              {/* CỘT TRÁI: NẾU ĐÃ THANH TOÁN -> HIỂN THỊ CHỨNG TỪ XÁC NHẬN & NÚT IN HÓA ĐƠN; NẾU CHƯA -> HIỂN THỊ MÃ VIETQR */}
              {isPaid ? (
                <div
                  style={{
                    background: ui.cardBg,
                    border: `1.5px solid ${ui.paidBorder}`,
                    borderRadius: 16,
                    padding: "26px",
                    boxShadow: ui.cardShadow,
                    textAlign: "left",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      marginBottom: 14,
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        background: ui.paidBg,
                        border: `1.5px solid ${ui.paidBorder}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "1.35rem",
                        flexShrink: 0,
                      }}
                    >
                      ✅
                    </div>
                    <div>
                      <div
                        style={{
                          fontFamily: MONO,
                          fontSize: "1.02rem",
                          fontWeight: 800,
                          color: ui.paidText,
                        }}
                      >
                        THANH TOÁN ĐÃ ĐƯỢC XÁC NHẬN
                      </div>
                      <div style={{ fontSize: "0.8rem", color: ui.muted, marginTop: 2 }}>
                        Hóa đơn điện tử &amp; bảo hành 12 tháng đã kích hoạt hợp lệ
                      </div>
                    </div>
                  </div>

                  <p style={{ color: ui.text, fontSize: "0.84rem", lineHeight: 1.55, margin: "0 0 18px 0" }}>
                    Hệ thống đã đối soát thành công khoản thanh toán cho đơn hàng{" "}
                    <strong style={{ fontFamily: MONO, color: ui.heading }}>{order.orderCode}</strong>. Đội ngũ kỹ thuật{" "}
                    <strong>VoltCore Lab</strong> đang kiểm tra và đóng gói linh kiện của bạn.
                  </p>

                  <div
                    style={{
                      background: ui.innerBg,
                      border: `1px solid ${ui.innerBorder}`,
                      borderRadius: 10,
                      padding: "16px 18px",
                      display: "grid",
                      gap: 11,
                      fontFamily: MONO,
                      fontSize: "0.81rem",
                      marginBottom: 18,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <span style={{ color: ui.muted }}>Số tiền đã thanh toán:</span>
                      <strong style={{ color: ui.paidText, fontSize: "1rem" }}>
                        {vnd(order.paymentInfo?.paidAmount || order.totalAmount)}
                      </strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <span style={{ color: ui.muted }}>Phương thức:</span>
                      <strong style={{ color: ui.heading, textAlign: "right" }}>
                        {order.paymentMethod === "BANK_TRANSFER"
                          ? "Chuyển khoản VietQR 24/7"
                          : order.paymentMethod === "MOMO"
                            ? "Ví MoMo"
                            : "Thanh toán COD (Đã gạch nợ)"}
                      </strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <span style={{ color: ui.muted }}>Thời điểm xác nhận:</span>
                      <span style={{ color: ui.heading, fontWeight: 600 }}>
                        {new Date(order.paymentInfo?.paidAt || order.updatedAt || order.createdAt).toLocaleString("vi-VN")}
                      </span>
                    </div>
                    {order.paymentInfo?.transactionId && (
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                        <span style={{ color: ui.muted }}>Mã tham chiếu GD:</span>
                        <strong style={{ color: ui.heading }}>
                          {order.paymentInfo.transactionId}
                          {order.paymentInfo.gateway ? ` (${order.paymentInfo.gateway})` : ""}
                        </strong>
                      </div>
                    )}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        borderTop: `1px dashed ${ui.dividerDashed}`,
                        paddingTop: 10,
                      }}
                    >
                      <span style={{ color: ui.muted }}>Bảo hành điện tử:</span>
                      <strong style={{ color: ui.accent }}>12 Tháng (Mã {order.orderCode})</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handlePrint}
                    style={{
                      width: "100%",
                      background: ui.btnPrimaryBg,
                      color: ui.btnPrimaryText,
                      border: "none",
                      borderRadius: 10,
                      padding: "13px 18px",
                      fontFamily: MONO,
                      fontSize: "0.88rem",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <span>🖨️</span>
                    <span>In hóa đơn bán hàng / Lưu PDF (Khổ A4)</span>
                  </button>

                  <div style={{ fontSize: "0.74rem", color: ui.muted, textAlign: "center", lineHeight: 1.45 }}>
                    Mẹo: Chọn máy in <strong>&quot;Save as PDF&quot;</strong> trong cửa sổ in để lưu bản hóa đơn điện tử PDF kèm dấu xác nhận.
                  </div>
                </div>
              ) : (
              <div
                style={{
                  background: ui.cardBg,
                  border: `1px solid ${ui.cardBorder}`,
                  borderRadius: 16,
                  padding: "26px",
                  boxShadow: ui.cardShadow,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    fontFamily: MONO,
                    fontSize: "1.05rem",
                    fontWeight: 800,
                    color: ui.accent,
                    marginBottom: 6,
                  }}
                >
                  <span>⚡</span>
                  <span>THANH TOÁN QUA MÃ VIETQR</span>
                </div>
                <p style={{ color: ui.muted, fontSize: "0.8rem", marginBottom: 20 }}>
                  Quét mã QR bằng ứng dụng ngân hàng hoặc MoMo — Hệ thống tự động xác nhận ngay khi nhận tiền
                </p>

                {/* VÙNG HIỂN THỊ MÃ QR VIETQR */}
                <div
                  style={{
                    background: "white",
                    borderRadius: 14,
                    padding: 16,
                    display: "inline-block",
                    boxShadow: ui.qrShadow,
                    border: `3px solid ${ui.qrBorder}`,
                    maxWidth: 320,
                    width: "100%",
                    boxSizing: "border-box",
                    margin: "0 auto 18px",
                  }}
                >
                  {qrImageUrl ? (
                    <img
                      src={qrImageUrl}
                      alt="VietQR Payment Code"
                      style={{
                        width: "100%",
                        height: "auto",
                        display: "block",
                        borderRadius: 8,
                      }}
                    />
                  ) : (
                    <div style={{ padding: "60px 0", color: "var(--text-muted)", fontFamily: MONO, fontSize: "0.85rem" }}>
                      Đang sinh mã QR...
                    </div>
                  )}
                </div>

                {/* NÚT TẢI MÃ QR */}
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 22 }}>
                  <button
                    type="button"
                    onClick={handleDownloadQR}
                    style={{
                      background: ui.accentSoftBg,
                      border: `1px solid ${ui.accentBorder}`,
                      color: ui.accent,
                      borderRadius: 6,
                      padding: "7px 16px",
                      fontFamily: MONO,
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    📥 Tải ảnh mã QR
                  </button>
                </div>

                {/* HỘP THÔNG TIN TÀI KHOẢN CHUYỂN KHOẢN CÓ NÚT COPY */}
                <div
                  style={{
                    background: ui.innerBg,
                    border: `1px solid ${ui.innerBorder}`,
                    borderRadius: 10,
                    padding: "16px 18px",
                    textAlign: "left",
                    display: "grid",
                    gap: 12,
                    fontFamily: MONO,
                    fontSize: "0.82rem",
                    marginBottom: 16,
                  }}
                >
                  {/* Ngân hàng */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: ui.muted }}>Ngân hàng:</span>
                    <strong style={{ color: ui.heading }}>
                      {bankConfig?.bankName || "MB Bank (Quân Đội)"}
                    </strong>
                  </div>

                  {/* Số tài khoản */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: ui.muted }}>Số tài khoản:</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ color: ui.accent, fontSize: "0.95rem" }}>
                        {bankConfig?.accountNo || "33669917012007"}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleCopy(bankConfig?.accountNo || "33669917012007", "acc")}
                        style={{
                          background: copiedKey === "acc" ? ui.green : ui.copyBtnBg,
                          color: copiedKey === "acc" ? "var(--accent-contrast)" : ui.copyBtnText,
                          border: "none",
                          borderRadius: 6,
                          minHeight: 28,
                          padding: "5px 10px",
                          fontSize: "0.72rem",
                          cursor: "pointer",
                          fontWeight: 700,
                        }}
                      >
                        {copiedKey === "acc" ? "Đã chép ✓" : "Sao chép"}
                      </button>
                    </div>
                  </div>

                  {/* Chủ tài khoản */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: ui.muted }}>Chủ tài khoản:</span>
                    <strong style={{ color: ui.heading }}>{bankConfig?.accountName || "NGO MINH QUAN"}</strong>
                  </div>

                  {/* Số tiền */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: ui.muted }}>Số tiền:</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ color: ui.green, fontSize: "1.05rem" }}>
                        {vnd(order.totalAmount)}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleCopy(String(order.totalAmount), "amt")}
                        style={{
                          background: copiedKey === "amt" ? ui.green : ui.copyBtnBg,
                          color: copiedKey === "amt" ? "var(--accent-contrast)" : ui.copyBtnText,
                          border: "none",
                          borderRadius: 6,
                          minHeight: 28,
                          padding: "5px 10px",
                          fontSize: "0.72rem",
                          cursor: "pointer",
                          fontWeight: 700,
                        }}
                      >
                        {copiedKey === "amt" ? "Đã chép ✓" : "Sao chép"}
                      </button>
                    </div>
                  </div>

                  {/* Nội dung chuyển khoản */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderTop: `1px dashed ${ui.dividerDashed}`,
                      paddingTop: 10,
                    }}
                  >
                    <span style={{ color: ui.amber, fontWeight: 600 }}>Nội dung CK:</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ color: ui.amber, fontSize: "0.95rem" }}>
                        {order.orderCode}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleCopy(order.orderCode, "code")}
                        style={{
                          background: copiedKey === "code" ? ui.green : "var(--status-warn)",
                          color: copiedKey === "code" ? "var(--accent-contrast)" : "var(--on-solid)",
                          border: "none",
                          borderRadius: 6,
                          minHeight: 28,
                          padding: "5px 10px",
                          fontSize: "0.72rem",
                          cursor: "pointer",
                          fontWeight: 800,
                        }}
                      >
                        {copiedKey === "code" ? "Đã chép ✓" : "Sao chép"}
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    background: ui.amberNoteBg,
                    border: `1px solid ${ui.amberNoteBorder}`,
                    borderRadius: 8,
                    padding: "10px 14px",
                    color: ui.amberNoteText,
                    fontSize: "0.74rem",
                    lineHeight: 1.5,
                    marginBottom: 16,
                    textAlign: "left",
                  }}
                >
                  ⚠️ <strong>Lưu ý quan trọng:</strong> Quý khách vui lòng giữ nguyên nội dung chuyển khoản là{" "}
                  <strong style={{ color: ui.heading }}>{order.orderCode}</strong> và đúng số tiền{" "}
                  <strong style={{ color: ui.heading }}>{vnd(order.totalAmount)}</strong> để hệ thống tự động đối soát &amp; xác nhận tức thì.
                </div>

                {/* HỘP TRẠNG THÁI CHECK THANH TOÁN TỰ ĐỘNG 24/7 (THAY THẾ NÚT BẤM THỦ CÔNG) */}
                {paymentSuccess || order.paymentStatus === "PAID" ? (
                  <div
                    style={{
                      background: ui.paidBg,
                      border: `1.5px solid ${ui.paidBorder}`,
                      borderRadius: 10,
                      padding: "16px",
                      color: ui.paidText,
                      fontFamily: MONO,
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: "0.92rem", marginBottom: 4 }}>
                      🎉 Đã nhận thanh toán tự động thành công!
                    </div>
                    <div style={{ fontSize: "0.76rem", lineHeight: 1.5, opacity: 0.92 }}>
                      Hệ thống đã đối soát giao dịch hợp lệ cho mã hóa đơn <strong>{order.orderCode}</strong>. VoltCore đang tiến hành đóng gói linh kiện cho bạn.
                    </div>
                    {order.paymentInfo?.transactionId && (
                      <div style={{ fontSize: "0.72rem", marginTop: 6, opacity: 0.85 }}>
                        Mã tham chiếu GD: <strong>{order.paymentInfo.transactionId}</strong>
                        {order.paymentInfo.gateway ? ` · Nguồn: ${order.paymentInfo.gateway}` : ""}
                      </div>
                    )}
                  </div>
                ) : order.status === "CANCELLED" ? (
                  <div
                    style={{
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px solid rgba(239, 68, 68, 0.35)",
                      borderRadius: 10,
                      padding: "14px",
                      color: ui.errorText,
                      fontFamily: MONO,
                      fontWeight: 700,
                      fontSize: "0.86rem",
                    }}
                  >
                    ❌ Đơn hàng này đã bị hủy — Ngừng tự động kiểm tra thanh toán.
                  </div>
                ) : (
                  <div
                    style={{
                      background: ui.autoBoxBg,
                      border: `1.5px solid ${ui.autoBoxBorder}`,
                      borderRadius: 10,
                      padding: "15px 16px",
                      textAlign: "left",
                      fontFamily: MONO,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div
                        className="vc-loading-spinner"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          border: `2.5px solid ${ui.autoSpinnerTrack}`,
                          borderTopColor: isDark ? ui.accent : ui.green,
                          animation: "vcAutoSpin 1s linear infinite",
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: "0.86rem",
                            fontWeight: 800,
                            color: isDark ? ui.accent : ui.green,
                          }}
                        >
                          Đang tự động kiểm tra giao dịch chuyển khoản...
                        </div>
                        <div style={{ fontSize: "0.73rem", color: ui.muted, marginTop: 3, lineHeight: 1.45 }}>
                          {order.paymentMethod === "COD"
                            ? "Đơn COD: Bạn có thể thanh toán tiền mặt khi nhận hàng, hoặc quét mã VietQR ở trên để hệ thống tự động gạch nợ trước."
                            : "Không cần bấm xác nhận hay tải lại trang. Trạng thái sẽ tự động chuyển sang ĐÃ THANH TOÁN sau vài giây khi tiền vào tài khoản."}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: 10,
                        paddingTop: 9,
                        borderTop: `1px dashed ${ui.dividerDashed}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                        fontSize: "0.7rem",
                        color: ui.muted,
                      }}
                    >
                      <span>
                        ● Quét tự động 3 giây/lần
                        {lastCheckedTime ? ` · Vừa đối soát lúc ${lastCheckedTime}` : ""}
                        {gatewayConfigured ? " · Cổng Auto-API" : " · Cổng Webhook 24/7"}
                      </span>
                      <button
                        type="button"
                        onClick={() => runAutoPaymentCheck()}
                        disabled={checkingNow}
                        style={{
                          background: "transparent",
                          border: `1px solid ${ui.innerBorder}`,
                          color: ui.heading,
                          borderRadius: 4,
                          padding: "3px 9px",
                          fontFamily: MONO,
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          cursor: checkingNow ? "wait" : "pointer",
                        }}
                      >
                        {checkingNow ? "Đang đối soát..." : "🔄 Kiểm tra ngay"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* CỘT PHẢI: CHI TIẾT HÓA ĐƠN ĐƠN HÀNG */}
              <div
                style={{
                  background: ui.cardBg,
                  border: `1px solid ${ui.cardBorder}`,
                  borderRadius: 16,
                  padding: "26px",
                  boxShadow: ui.cardShadow,
                }}
              >
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: "1.05rem",
                    fontWeight: 700,
                    color: ui.heading,
                    marginBottom: 18,
                    paddingBottom: 12,
                    borderBottom: `1px solid ${ui.dividerSoft}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>📋 Chi tiết hóa đơn linh kiện</span>
                  <span style={{ fontSize: "0.78rem", color: ui.accent }}>
                    {order.itemCount} sản phẩm
                  </span>
                </div>

                {/* THÔNG TIN KHÁCH HÀNG & GIAO NHẬN */}
                <div
                  style={{
                    background: ui.innerBg,
                    border: `1px solid ${ui.innerBorder}`,
                    borderRadius: 10,
                    padding: "14px 16px",
                    marginBottom: 20,
                    fontSize: "0.82rem",
                    display: "grid",
                    gap: 8,
                    fontFamily: MONO,
                  }}
                >
                  <div>
                    <span style={{ color: ui.muted }}>Người nhận: </span>
                    <strong style={{ color: ui.heading }}>{order.shipping.fullName}</strong> · {order.shipping.phone}
                  </div>
                  {order.shipping.email && (
                    <div>
                      <span style={{ color: ui.muted }}>Email: </span>
                      <span style={{ color: ui.heading }}>{order.shipping.email}</span>
                    </div>
                  )}
                  <div>
                    <span style={{ color: ui.muted }}>Địa chỉ nhận: </span>
                    <span style={{ color: ui.heading }}>
                      {[
                        order.shipping.street,
                        order.shipping.ward,
                        order.shipping.district,
                        order.shipping.province,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </div>
                  {order.shipping.note && (
                    <div>
                      <span style={{ color: ui.muted }}>Ghi chú: </span>
                      <span style={{ color: ui.amber, fontWeight: 600 }}>{order.shipping.note}</span>
                    </div>
                  )}
                </div>

                {/* DANH SÁCH LINH KIỆN MUA */}
                <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
                  {order.items.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        paddingBottom: 10,
                        borderBottom: `1px solid ${ui.dividerItem}`,
                      }}
                    >
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 6,
                          background: ui.innerBg,
                          border: `1px solid ${ui.innerBorder}`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                          flexShrink: 0,
                        }}
                      >
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            onError={(e) => {
                              e.target.src = "/assets/products/Microcontrollers.png";
                            }}
                            style={{ width: "100%", height: "100%", objectFit: "contain" }}
                          />
                        ) : (
                          <span style={{ fontSize: "20px" }}>🔌</span>
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: MONO, fontSize: "0.85rem", fontWeight: 700, color: ui.heading, lineHeight: 1.35 }}>
                          {item.name}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: ui.muted, marginTop: 2 }}>
                          {item.brand ? `${item.brand} · ` : ""}
                          {vnd(item.price)} × {item.quantity}
                        </div>
                      </div>

                      <div style={{ fontFamily: MONO, fontSize: "0.88rem", fontWeight: 700, color: ui.accent }}>
                        {vnd(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* BẢNG TỔNG TIỀN */}
                <div style={{ display: "grid", gap: 10, borderTop: `1px solid ${ui.dividerSoft}`, paddingTop: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: ui.muted }}>
                    <span>Tạm tính tiền hàng:</span>
                    <span style={{ fontFamily: MONO, color: ui.heading, fontWeight: 600 }}>{vnd(order.subtotal)}</span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: ui.muted }}>
                    <span>Phí vận chuyển:</span>
                    <span style={{ fontFamily: MONO, fontWeight: 600, color: order.shippingFee === 0 ? ui.green : ui.heading }}>
                      {order.shippingFee === 0 ? "Miễn phí" : vnd(order.shippingFee)}
                    </span>
                  </div>

                  {Number(order.discount || 0) > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: ui.muted }}>
                      <span>Giảm giá / Chiết khấu:</span>
                      <span style={{ fontFamily: MONO, fontWeight: 600, color: ui.green }}>
                        -{vnd(order.discount)}
                      </span>
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "1.15rem",
                      fontWeight: 800,
                      color: ui.heading,
                      borderTop: `1px dashed ${ui.dividerDashed}`,
                      paddingTop: 12,
                      marginTop: 4,
                    }}
                  >
                    <span>Tổng tiền thanh toán:</span>
                    <span style={{ fontFamily: MONO, color: ui.accent, fontSize: "1.3rem" }}>
                      {vnd(order.totalAmount)}
                    </span>
                  </div>
                </div>

                {/* NÚT ĐIỀU HƯỚNG */}
                <div style={{ display: "flex", gap: 12, marginTop: 28 }}>
                  <Link
                    to="/shop"
                    style={{
                      flex: 1,
                      textAlign: "center",
                      background: ui.btnSecondaryBg,
                      border: `1px solid ${ui.btnSecondaryBorder}`,
                      color: ui.btnSecondaryText,
                      padding: "12px",
                      borderRadius: 8,
                      fontFamily: MONO,
                      fontWeight: 700,
                      fontSize: "0.85rem",
                      textDecoration: "none",
                    }}
                  >
                    ← Tiếp tục mua sắm
                  </Link>
                  <Link
                    to="/"
                    style={{
                      flex: 1,
                      textAlign: "center",
                      background: ui.btnPrimaryBg,
                      color: ui.btnPrimaryText,
                      padding: "12px",
                      borderRadius: 8,
                      fontFamily: MONO,
                      fontWeight: 800,
                      fontSize: "0.85rem",
                      textDecoration: "none",
                    }}
                  >
                    Về trang chủ →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <PrintableInvoice
        order={order}
        isPaid={isPaid}
        bankConfig={bankConfig}
        qrImageUrl={qrImageUrl}
      />

      <Footer variant="store" />
    </>
  );
}
