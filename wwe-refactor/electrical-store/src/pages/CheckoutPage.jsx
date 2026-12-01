import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { useCart, clearCart } from "../lib/cart.js";
import { vnd } from "../lib/format.js";
import { useAuth } from "../lib/auth.jsx";
import { api } from "../lib/api.js";
import { usePageStylesheets } from "../lib/usePageStyles.js";

const MONO = "'JetBrains Mono', monospace";

const PROVINCES = [
  "TP. Hồ Chí Minh",
  "Hà Nội",
  "Đà Nẵng",
  "Bình Dương",
  "Đồng Nai",
  "Hải Phòng",
  "Cần Thơ",
  "Bà Rịa - Vũng Tàu",
  "Bắc Ninh",
  "Quảng Ninh",
  "Khánh Hòa",
  "Lâm Đồng",
  "Huế",
  "Nghệ An",
  "Thanh Hóa",
  "Tỉnh thành khác...",
];

export default function CheckoutPage() {
  const ready = usePageStylesheets([
    "/styles/variant/style.css",
    "/styles/shop-page.css",
  ]);

  const cart = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Form Shipping State (tự động điền từ tài khoản đăng nhập nếu có)
  const [fullName, setFullName] = useState(() => user?.username || "");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(() => user?.email || "");
  const [province, setProvince] = useState("TP. Hồ Chí Minh");
  const [district, setDistrict] = useState("");
  const [street, setStreet] = useState("");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");

  const [syncedUserKey, setSyncedUserKey] = useState(() => user?.username || user?.email || "");
  const currentUserKey = user?.username || user?.email || "";
  if (currentUserKey && currentUserKey !== syncedUserKey) {
    setSyncedUserKey(currentUserKey);
    if (user?.username && !fullName) setFullName(user.username);
    if (user?.email && !email) setEmail(user.email);
  }

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    document.title = "Thanh toán đơn hàng – VoltCore Electronics";
  }, []);

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shippingFee = subtotal >= 500000 || subtotal === 0 ? 0 : 30000;
  const totalAmount = subtotal + shippingFee;

  // Hệ màu đồng bộ qua biến CSS chuẩn Light / Dark Theme
  const ui = {
    text: "var(--text)",
    heading: "var(--text-heading)",
    muted: "var(--text-muted)",
    label: "var(--text-sub)",
    accent: "var(--accent)",
    accentSoftBg: "var(--accent-soft)",
    accentBorder: "var(--accent)",
    headerDivider: "var(--border)",
    cardBg: "var(--card-solid)",
    cardBorder: "var(--border)",
    cardShadow: "var(--shadow-card)",
    inputBg: "var(--input-bg)",
    inputBorder: "var(--border-strong)",
    optionBg: "var(--option-bg)",
    optionBorder: "var(--border)",
    thumbBg: "var(--input-bg)",
    thumbBorder: "var(--border2)",
    dividerSoft: "var(--border)",
    dividerItem: "var(--border2)",
    dividerDashed: "var(--border-dashed)",
    green: "var(--green)",
    btnBg: "var(--accent)",
    btnText: "var(--accent-contrast)",
    btnShadow: "var(--accent-shadow)",
    badgeBg: "var(--accent)",
    badgeText: "var(--accent-contrast)",
    errorBg: "var(--status-err-bg)",
    errorBorder: "var(--status-err)",
    errorText: "var(--status-err)",
  };

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 14px",
    background: ui.inputBg,
    border: `1px solid ${ui.inputBorder}`,
    borderRadius: 8,
    color: ui.text,
    fontFamily: MONO,
    fontSize: "0.88rem",
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (cart.length === 0) {
      setErrorMsg("Giỏ hàng của bạn đang trống! Vui lòng chọn sản phẩm trước khi thanh toán.");
      return;
    }

    if (!fullName.trim() || !phone.trim() || !street.trim()) {
      setErrorMsg("Vui lòng điền đầy đủ Họ tên, Số điện thoại và Địa chỉ giao hàng.");
      return;
    }

    // Kiểm tra định dạng số điện thoại Việt Nam
    const cleanPhone = phone.replace(/\s+/g, "");
    if (!/^(0|\+84)[3|5|7|8|9][0-9]{8}$/.test(cleanPhone)) {
      setErrorMsg("Số điện thoại không hợp lệ. Vui lòng nhập đúng số điện thoại (vd: 0912345678).");
      return;
    }

    try {
      setBusy(true);

      const payload = {
        items: cart.map((i) => ({
          slug: i.slug || i.id,
          name: i.name,
          brand: i.brand || "",
          image: i.img || i.image || "",
          price: i.price,
          quantity: i.qty,
        })),
        shipping: {
          fullName: fullName.trim(),
          phone: cleanPhone,
          email: email.trim(),
          province,
          district: district.trim() || province,
          street: street.trim(),
          note: note.trim(),
        },
        paymentMethod,
      };

      const res = await api("/api/orders", {
        method: "POST",
        body: payload,
      });

      if (!res.ok) {
        setErrorMsg(res.data?.error || "Không thể tạo đơn hàng, vui lòng thử lại!");
        return;
      }

      const orderCode = res.data?.orderCode || res.data?.order?.orderCode;

      // Xóa sạch giỏ hàng sau khi đặt thành công
      clearCart();

      // Chuyển hướng ngay tới trang Hóa đơn & Thanh toán VietQR
      navigate(`/payment/${orderCode}`);
    } catch (err) {
      setErrorMsg(err?.message || "Lỗi kết nối khi gửi đơn hàng");
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;

  return (
    <>
      <Navbar
        logo="icon"
        links={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/shop" },
          { label: "Blog", to: "/blog" },
          { label: "Contact", to: "/contact" },
        ]}
      />

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "120px 5% 80px", color: ui.text }}>
        {/* Breadcrumb */}
        <div style={{ fontFamily: MONO, fontSize: "0.78rem", color: ui.muted, marginBottom: 20 }}>
          <Link to="/" style={{ color: "inherit", textDecoration: "none" }}>Home</Link>
          <span style={{ margin: "0 8px", opacity: 0.5 }}>›</span>
          <Link to="/shop" style={{ color: "inherit", textDecoration: "none" }}>Shop</Link>
          <span style={{ margin: "0 8px", opacity: 0.5 }}>›</span>
          <span style={{ color: ui.accent, fontWeight: 600 }}>Thanh toán hóa đơn</span>
        </div>

        {/* Tiêu đề trang */}
        <div style={{ marginBottom: 28, borderBottom: `1px solid ${ui.headerDivider}`, paddingBottom: 16 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: "0.74rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: ui.accent,
              fontFamily: MONO,
              marginBottom: 6,
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: ui.accent, display: "inline-block" }} />
            SECURE CHECKOUT &amp; VIETQR GATEWAY
          </div>
          <h1
            style={{
              fontFamily: MONO,
              fontSize: "clamp(1.6rem, 3vw, 2.2rem)",
              fontWeight: 800,
              color: ui.heading,
              margin: 0,
            }}
          >
            Thanh toán &amp; <span style={{ color: ui.accent }}>Tạo hóa đơn</span>
          </h1>
        </div>

        {/* NẾU GIỎ HÀNG TRỐNG */}
        {cart.length === 0 ? (
          <div
            style={{
              background: ui.cardBg,
              border: `1px solid ${ui.cardBorder}`,
              boxShadow: ui.cardShadow,
              borderRadius: 16,
              padding: "60px 24px",
              textAlign: "center",
              maxWidth: 580,
              margin: "30px auto",
            }}
          >
            <div style={{ fontSize: "3.5rem", marginBottom: 14 }}>🛒</div>
            <h2 style={{ fontFamily: MONO, fontSize: "1.3rem", fontWeight: 700, color: ui.heading, marginBottom: 10 }}>
              Giỏ hàng của bạn đang trống
            </h2>
            <p style={{ color: ui.muted, fontSize: "0.9rem", marginBottom: 26, lineHeight: 1.6 }}>
              Bạn chưa có linh kiện nào trong giỏ hàng. Hãy dạo quanh cửa hàng và chọn những module vi điều khiển, cảm biến yêu thích nhé!
            </p>
            <Link
              to="/shop"
              style={{
                display: "inline-block",
                background: ui.btnBg,
                color: ui.btnText,
                padding: "12px 28px",
                borderRadius: 8,
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: "0.88rem",
                textDecoration: "none",
                boxShadow: ui.btnShadow,
              }}
            >
              ← Khám phá cửa hàng linh kiện
            </Link>
          </div>
        ) : (
          /* FORM ĐẶT HÀNG 2 CỘT */
          <form onSubmit={handleSubmit} noValidate>
            {errorMsg && (
              <div
                style={{
                  background: ui.errorBg,
                  border: `1px solid ${ui.errorBorder}`,
                  borderRadius: 8,
                  padding: "12px 16px",
                  color: ui.errorText,
                  fontFamily: MONO,
                  fontSize: "0.85rem",
                  marginBottom: 24,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span>⚠️</span>
                <span>{errorMsg}</span>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
                gap: 28,
                alignItems: "start",
              }}
            >
              {/* CỘT TRÁI: THÔNG TIN GIAO HÀNG & PHƯƠNG THỨC THANH TOÁN */}
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                {/* 1. THÔNG TIN NGƯỜI NHẬN */}
                <div
                  style={{
                    background: ui.cardBg,
                    border: `1px solid ${ui.cardBorder}`,
                    borderRadius: 14,
                    padding: "24px 26px",
                    boxShadow: ui.cardShadow,
                  }}
                >
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: "1rem",
                      fontWeight: 700,
                      color: ui.accent,
                      marginBottom: 18,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>📍</span>
                    <span>1. Thông tin giao nhận hàng</span>
                  </div>

                  <div style={{ display: "grid", gap: 16 }}>
                    <div>
                      <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                        Họ và tên người nhận <span style={{ color: "var(--status-err)" }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="vd: Nguyễn Văn A"
                        required
                        style={inputStyle}
                      />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                          Số điện thoại <span style={{ color: "var(--status-err)" }}>*</span>
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="vd: 0912345678"
                          required
                          style={inputStyle}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                          Email nhận hóa đơn
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="email@example.com"
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                          Tỉnh / Thành phố <span style={{ color: "var(--status-err)" }}>*</span>
                        </label>
                        <select
                          value={province}
                          onChange={(e) => setProvince(e.target.value)}
                          style={{
                            ...inputStyle,
                            fontSize: "0.85rem",
                            cursor: "pointer",
                          }}
                        >
                          {PROVINCES.map((p) => (
                            <option key={p} value={p} style={{ background: ui.cardBg, color: ui.text }}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                          Quận / Huyện
                        </label>
                        <input
                          type="text"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="vd: Quận 1, Cầu Giấy..."
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div>
                      <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                        Địa chỉ nhận hàng cụ thể (Số nhà, đường...) <span style={{ color: "var(--status-err)" }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="vd: 123 Đường Nguyễn Huệ, Phường Bến Nghé"
                        required
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontFamily: MONO, fontSize: "0.78rem", fontWeight: 600, color: ui.label, marginBottom: 6 }}>
                        Ghi chú đơn hàng (Tùy chọn)
                      </label>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Ghi chú thêm về thời gian giao hàng, gọi trước khi đến..."
                        style={{
                          ...inputStyle,
                          padding: "10px 14px",
                          fontSize: "0.85rem",
                          resize: "vertical",
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. PHƯƠNG THỨC THANH TOÁN */}
                <div
                  style={{
                    background: ui.cardBg,
                    border: `1px solid ${ui.cardBorder}`,
                    borderRadius: 14,
                    padding: "24px 26px",
                    boxShadow: ui.cardShadow,
                  }}
                >
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: "1rem",
                      fontWeight: 700,
                      color: ui.accent,
                      marginBottom: 16,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>💳</span>
                    <span>2. Chọn phương thức thanh toán</span>
                  </div>

                  <div style={{ display: "grid", gap: 12 }}>
                    {/* OPTION 1: VIETQR (RECOMMENDED) */}
                    <label
                      onClick={() => setPaymentMethod("BANK_TRANSFER")}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 14,
                        padding: "16px 18px",
                        background: paymentMethod === "BANK_TRANSFER" ? ui.accentSoftBg : ui.optionBg,
                        border: paymentMethod === "BANK_TRANSFER" ? `2px solid ${ui.accentBorder}` : `1px solid ${ui.optionBorder}`,
                        borderRadius: 10,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "BANK_TRANSFER"}
                        onChange={() => setPaymentMethod("BANK_TRANSFER")}
                        style={{ marginTop: 4, accentColor: ui.accent }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                          <span style={{ fontFamily: MONO, fontWeight: 700, color: ui.heading, fontSize: "0.95rem" }}>
                            ⚡ Chuyển khoản VietQR 24/7 (Quét mã QR Ngân hàng)
                          </span>
                          <span
                            style={{
                              background: ui.badgeBg,
                              color: ui.badgeText,
                              fontSize: "0.68rem",
                              fontWeight: 800,
                              padding: "2px 8px",
                              borderRadius: 4,
                              fontFamily: MONO,
                            }}
                          >
                            KHUYÊN DÙNG
                          </span>
                        </div>
                        <div style={{ color: ui.muted, fontSize: "0.8rem", lineHeight: 1.5 }}>
                          Thanh toán tức thì qua mã QR chuẩn Napas 247 trên mọi ứng dụng Ngân hàng (MB, VCB, Techcombank, VPBank, ACB...) và ví MoMo.
                        </div>
                      </div>
                    </label>

                    {/* OPTION 2: COD */}
                    <label
                      onClick={() => setPaymentMethod("COD")}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 14,
                        padding: "16px 18px",
                        background: paymentMethod === "COD" ? ui.accentSoftBg : ui.optionBg,
                        border: paymentMethod === "COD" ? `2px solid ${ui.accentBorder}` : `1px solid ${ui.optionBorder}`,
                        borderRadius: 10,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "COD"}
                        onChange={() => setPaymentMethod("COD")}
                        style={{ marginTop: 4, accentColor: ui.accent }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontFamily: MONO, fontWeight: 700, color: ui.heading, fontSize: "0.95rem", marginBottom: 4 }}>
                          📦 Thanh toán tiền mặt khi nhận hàng (COD)
                        </div>
                        <div style={{ color: ui.muted, fontSize: "0.8rem", lineHeight: 1.5 }}>
                          Thanh toán tiền mặt trực tiếp cho nhân viên giao hàng khi nhận linh kiện.
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* CỘT PHẢI: TÓM TẮT ĐƠN HÀNG & NÚT TẠO HÓA ĐƠN */}
              <div
                style={{
                  background: ui.cardBg,
                  border: `1px solid ${ui.cardBorder}`,
                  borderRadius: 14,
                  padding: "24px 26px",
                  position: "sticky",
                  top: 90,
                  boxShadow: ui.cardShadow,
                }}
              >
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: "1rem",
                    fontWeight: 700,
                    color: ui.heading,
                    marginBottom: 16,
                    paddingBottom: 12,
                    borderBottom: `1px solid ${ui.dividerSoft}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span>🧾 Đơn hàng ({cart.reduce((s, i) => s + i.qty, 0)} linh kiện)</span>
                  <Link to="/shop" style={{ fontSize: "0.75rem", color: ui.accent, textDecoration: "none", fontWeight: 700 }}>
                    Sửa giỏ hàng
                  </Link>
                </div>

                {/* DANH SÁCH LINH KIỆN TRONG ĐƠN */}
                <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 280, overflowY: "auto", marginBottom: 20 }}>
                  {cart.map((item) => (
                    <div
                      key={item.id}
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
                          width: 48,
                          height: 48,
                          borderRadius: 6,
                          background: ui.thumbBg,
                          border: `1px solid ${ui.thumbBorder}`,
                          overflow: "hidden",
                          flexShrink: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <img
                          src={item.img}
                          alt={item.name}
                          onError={(e) => {
                            e.target.src = "/assets/products/Microcontrollers.png";
                          }}
                          style={{ width: "100%", height: "100%", objectFit: "contain" }}
                        />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: MONO, fontSize: "0.82rem", fontWeight: 700, color: ui.heading, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {item.name}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: ui.muted }}>
                          {vnd(item.price)} × {item.qty}
                        </div>
                      </div>

                      <div style={{ fontFamily: MONO, fontSize: "0.85rem", fontWeight: 700, color: ui.accent }}>
                        {vnd(item.price * item.qty)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* TÍNH TOÁN TIỀN */}
                <div style={{ display: "grid", gap: 10, borderTop: `1px solid ${ui.dividerSoft}`, paddingTop: 14, marginBottom: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: ui.muted }}>
                    <span>Tạm tính tiền hàng:</span>
                    <span style={{ fontFamily: MONO, color: ui.heading, fontWeight: 600 }}>{vnd(subtotal)}</span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: ui.muted }}>
                    <span>Phí vận chuyển toàn quốc:</span>
                    <span style={{ fontFamily: MONO, fontWeight: 600, color: shippingFee === 0 ? ui.green : ui.heading }}>
                      {shippingFee === 0 ? "Miễn phí (Đơn > 500k)" : vnd(shippingFee)}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "1.1rem",
                      fontWeight: 800,
                      color: ui.heading,
                      borderTop: `1px dashed ${ui.dividerDashed}`,
                      paddingTop: 12,
                      marginTop: 4,
                    }}
                  >
                    <span>Tổng thanh toán:</span>
                    <span style={{ fontFamily: MONO, color: ui.accent, fontSize: "1.25rem" }}>
                      {vnd(totalAmount)}
                    </span>
                  </div>
                </div>

                {/* NÚT TẠO HÓA ĐƠN & THANH TOÁN */}
                <button
                  type="submit"
                  disabled={busy}
                  style={{
                    width: "100%",
                    padding: "14px 20px",
                    background: ui.btnBg,
                    color: ui.btnText,
                    border: "none",
                    borderRadius: 8,
                    fontFamily: MONO,
                    fontWeight: 800,
                    fontSize: "0.95rem",
                    cursor: busy ? "not-allowed" : "pointer",
                    boxShadow: ui.btnShadow,
                    transition: "all 0.15s",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  {busy ? "Đang tạo hóa đơn..." : paymentMethod === "BANK_TRANSFER" ? "⚡ Tạo hóa đơn & Quét mã VietQR →" : "📦 Xác nhận đặt hàng (COD) →"}
                </button>

                <div style={{ textAlign: "center", fontSize: "0.72rem", color: ui.muted, marginTop: 12 }}>
                  🔒 Giao dịch bảo mật qua cổng thanh toán liên ngân hàng Napas 247
                </div>
              </div>
            </div>
          </form>
        )}
      </main>

      <Footer variant="store" />
    </>
  );
}
