import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import LanguageSwitch from "../components/LanguageSwitch.jsx";
import ThemeSwitch from "../components/ThemeSwitch.jsx";
import UserAvatar from "../components/UserAvatar.jsx";
import { FlagVN, FlagGB } from "../components/FlagIcons.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useApi } from "../lib/useApi.js";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useToast } from "../lib/toast.jsx";
import { scaleAvatarFile } from "../lib/imageOptimize.js";
import { dateLabel, vnd } from "../lib/format.js";
import { useTranslation, useLanguage } from "../lib/i18n.jsx";
import "../styles/account.css";

const MONO = "'JetBrains Mono', monospace";

function resolveOrderStatusPill(order, t) {
  const status = String(order?.status || "").toUpperCase();
  const paymentStatus = String(order?.paymentStatus || "").toUpperCase();
  const method = String(order?.paymentMethod || "").toUpperCase();

  if (status === "CANCELLED") {
    return { label: t("account.statusCancelled"), cls: "is-cancelled" };
  }
  if (status === "COMPLETED") {
    return { label: t("account.statusCompleted"), cls: "is-paid" };
  }
  if (status === "SHIPPING") {
    return { label: t("account.statusShipping"), cls: "is-shipping" };
  }
  if (paymentStatus === "PAID") {
    return { label: t("account.statusPaid"), cls: "is-paid" };
  }
  if (status === "CONFIRMED") {
    return { label: t("account.statusConfirmed"), cls: "is-paid" };
  }
  if (method === "COD") {
    return { label: t("account.statusCodPending"), cls: "is-shipping" };
  }
  return { label: t("account.statusPending"), cls: "is-pending" };
}

function SvgCamera() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function Profile() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const me = useApi("/api/auth/me");
  const info = me.data?.loggedIn ? me.data : null;
  const activeAvatar = user?.avatar || info?.avatar || "";

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingAvatar(true);
    try {
      // 1. Thu phóng & cắt vuông 256x256 WebP ngay trên trình duyệt
      const scaled = await scaleAvatarFile(file, { size: 256, quality: 0.84 });
      // 2. Gửi lên Server để chuẩn hóa lần 2 qua sharp & lưu MongoDB
      const res = await api("/api/auth/avatar", { avatar: scaled.dataUrl });
      if (!res.ok || !res.data?.avatar) {
        toast(res.data?.error || t("account.avatarErrorToast"));
        return;
      }
      setUser((prev) => (prev ? { ...prev, avatar: res.data.avatar } : prev));
      toast(t("account.avatarUpdatedToast"));
    } catch (err) {
      toast(err?.message || t("account.avatarErrorToast"));
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div>
      <div className="auth-header" style={{ marginBottom: 20 }}>
        <div className="auth-badge">
          <span className="badge-dot"></span> {t("account.badge")}
        </div>
        <h1>{t("account.title")}</h1>
      </div>

      <div className="vc-profile-avatar-wrap">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={handleAvatarFileChange}
        />
        <button
          type="button"
          className="vc-profile-avatar-btn"
          disabled={uploadingAvatar}
          aria-label={t("account.avatarChangeBadge")}
          onClick={() => fileInputRef.current?.click()}
        >
          <UserAvatar
            src={activeAvatar}
            username={user?.username || info?.username || ""}
            size={88}
            fallbackMode="icon"
            style={{ border: "none" }}
          />
          <span
            className={`vc-profile-avatar-overlay${
              uploadingAvatar ? " is-uploading" : ""
            }`}
          >
            <SvgCamera />
            <span>
              {uploadingAvatar
                ? "..."
                : t("account.avatarChangeBadge")}
            </span>
          </span>
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gap: 12,
          fontFamily: MONO,
          fontSize: "0.86rem",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: "16px 20px",
        }}
      >
        <div>
          <span style={{ color: "var(--text-muted)" }}>{t("account.username")} </span>
          <strong style={{ color: "var(--accent)" }}>
            {info?.username ?? "…"}
          </strong>
        </div>
        {info ? (
          <>
            <div>
              <span style={{ color: "var(--text-muted)" }}>{t("account.email")} </span>
              <span>{info.email}</span>
            </div>
            <div>
              <span style={{ color: "var(--text-muted)" }}>
                {t("account.memberSince")}{" "}
              </span>
              <span>{dateLabel(info.created_at)}</span>
            </div>
          </>
        ) : (
          me.loading && (
            <div style={{ color: "var(--text-muted)" }}>{t("common.loading")}</div>
          )
        )}
        <div
          style={{
            color: "var(--text-muted)",
            fontSize: "0.78rem",
            lineHeight: 1.55,
            borderTop: "1px dashed var(--border)",
            paddingTop: 10,
          }}
        >
          {t("account.ordersNotice")}
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const ready = usePageStylesheets([
    "/styles/variant/style.css",
    "/styles/variant/auth.css",
  ]);
  const { user, ready: authReady, logout } = useAuth();
  const { t } = useTranslation();
  const { lang } = useLanguage();
  const navigate = useNavigate();

  const [orderState, setOrderState] = useState({
    items: [],
    loadedFor: null,
  });
  const [lookupInput, setLookupInput] = useState("");

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title =
      lang === "en" ? "Account & Order History - VoltCore" : "Tài khoản & Đơn hàng - VoltCore";
  }, [lang]);

  useEffect(() => {
    if (authReady && !user) {
      navigate("/login", { state: { next: "/account" } });
    }
  }, [authReady, user, navigate]);

  const userKey = user?.id || user?.username || null;
  const ordersLoading = Boolean(userKey) && orderState.loadedFor !== userKey;

  useEffect(() => {
    if (!userKey) return undefined;
    let active = true;

    api("/api/orders/user/my-orders")
      .then((res) => {
        if (!active) return;
        setOrderState({
          items: res.ok && Array.isArray(res.data) ? res.data : [],
          loadedFor: userKey,
        });
      })
      .catch(() => {
        if (!active) return;
        setOrderState({
          items: [],
          loadedFor: userKey,
        });
      });

    return () => {
      active = false;
    };
  }, [userKey]);

  const orders = useMemo(
    () => (Array.isArray(orderState.items) ? orderState.items : []),
    [orderState.items]
  );

  const filteredOrders = useMemo(() => {
    const q = lookupInput.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((ord) => {
      const code = String(ord.orderCode || "").toLowerCase();
      const parts = Array.isArray(ord.items)
        ? ord.items.map((it) => String(it.name || "").toLowerCase()).join(" ")
        : "";
      return code.includes(q) || parts.includes(q);
    });
  }, [orders, lookupInput]);

  const orderStats = useMemo(() => {
    let paidCnt = 0;
    let totalSpent = 0;
    for (const o of orders) {
      if (String(o.status || "").toUpperCase() === "CANCELLED") continue;
      totalSpent += Number(o.totalAmount || 0);
      if (
        String(o.paymentStatus || "").toUpperCase() === "PAID" ||
        ["CONFIRMED", "COMPLETED"].includes(String(o.status || "").toUpperCase())
      ) {
        paidCnt += 1;
      }
    }
    return {
      total: orders.length,
      paid: paidCnt,
      spent: totalSpent,
    };
  }, [orders]);

  if (!ready || !authReady || !user) return null;

  const showAlert = (msg, type) => {
    setAlertMsg(msg);
    setAlertType(type);
  };

  const handleOpenInvoiceLookup = (e) => {
    e.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/invoice/${encodeURIComponent(cleaned)}`);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (pw.next !== pw.confirm) {
      return showAlert("Mật khẩu xác nhận không khớp", "error");
    }
    setBusy(true);
    try {
      const res = await api("/api/auth/change-password", {
        currentPassword: pw.current,
        newPassword: pw.next,
        confirmPassword: pw.confirm,
      });
      if (!res.ok) {
        showAlert(res.data.error || "Đổi mật khẩu thất bại", "error");
      } else {
        showAlert("Đổi mật khẩu thành công!", "success");
        setPw({ current: "", next: "", confirm: "" });
      }
    } catch {
      showAlert("Không thể kết nối server", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Navbar
        logo="icon"
        logoHref="/"
        links={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/shop" },
          { label: "Blog", to: "/blog" },
          { label: "Contact", to: "/contact" },
        ]}
      />

      <main className="auth-wrapper" style={{ alignItems: "flex-start" }}>
        <div className="vc-account-shell">
          {/* 1. BẢNG LỊCH SỬ ĐƠN HÀNG & HÓA ĐƠN ĐIỆN TỬ (Order History) */}
          <section
            className="vc-account-orders-card"
            aria-labelledby="vc-orders-heading"
          >
            <div className="vc-orders-top">
              <div className="vc-orders-heading-group">
                <div className="vc-orders-kicker">
                  <span className="vc-orders-kicker-dot" />
                  <span>{t("account.ordersBadge")}</span>
                </div>
                <h2 id="vc-orders-heading" className="vc-orders-title">
                  {t("account.ordersTitle")}
                </h2>
                <p className="vc-orders-subtitle">{t("account.ordersSubtitle")}</p>
              </div>

              <form
                className="vc-orders-lookup-bar"
                onSubmit={handleOpenInvoiceLookup}
              >
                <input
                  type="text"
                  className="vc-orders-lookup-input"
                  placeholder={t("account.orderLookupPlaceholder")}
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                />
                {/^VC-[A-Z0-9-]{4,}$/i.test(lookupInput.trim()) && (
                  <button type="submit" className="vc-orders-lookup-btn">
                    {t("account.openInvoiceDirect")}
                  </button>
                )}
              </form>
            </div>

            {orders.length > 0 && (
              <div className="vc-orders-stats-strip">
                <div className="vc-orders-stat-item">
                  <span className="vc-orders-stat-label">{t("account.statTotalOrders")}</span>
                  <span className="vc-orders-stat-val">{orderStats.total}</span>
                </div>
                <div className="vc-orders-stat-item">
                  <span className="vc-orders-stat-label">{t("account.statPaidOrders")}</span>
                  <span className="vc-orders-stat-val is-ok">{orderStats.paid}</span>
                </div>
                <div className="vc-orders-stat-item">
                  <span className="vc-orders-stat-label">{t("account.statTotalSpent")}</span>
                  <span className="vc-orders-stat-val is-accent">
                    {vnd(orderStats.spent)}
                  </span>
                </div>
              </div>
            )}

            {ordersLoading ? (
              <div className="vc-orders-empty">
                <p>{t("common.loading")}</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="vc-orders-empty">
                <h3>{t("account.emptyOrdersTitle")}</h3>
                <p>{t("account.emptyOrdersDesc")}</p>
                <Link to="/shop" className="vc-order-invoice-btn">
                  {t("account.exploreShopBtn")}
                </Link>
              </div>
            ) : (
              <div className="vc-orders-table-wrap">
                <table className="vc-orders-table">
                  <thead>
                    <tr>
                      <th>{t("account.colOrderCode")}</th>
                      <th>{t("account.colDate")}</th>
                      <th>{t("account.colComponents")}</th>
                      <th>{t("account.colPayment")}</th>
                      <th>{t("account.colStatus")}</th>
                      <th className="is-right">{t("account.colTotal")}</th>
                      <th className="is-right">{t("account.colInvoice")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((ord) => {
                      const st = resolveOrderStatusPill(ord, t);
                      const itemSummary = Array.isArray(ord.items)
                        ? ord.items
                            .map((it) => `${it.name} (×${it.quantity || it.qty || 1})`)
                            .join(", ")
                        : `${ord.itemCount || 1} sản phẩm`;

                      return (
                        <tr key={ord._id || ord.orderCode}>
                          <td className="vc-order-code-cell">
                            <Link
                              to={`/invoice/${encodeURIComponent(ord.orderCode)}`}
                              className="vc-order-code-link"
                            >
                              {ord.orderCode}
                            </Link>
                          </td>
                          <td className="vc-order-date-cell">
                            {dateLabel(ord.createdAt)}
                          </td>
                          <td className="vc-order-items-cell" title={itemSummary}>
                            {itemSummary}
                          </td>
                          <td>
                            <span className="vc-order-pill is-method">
                              {ord.paymentMethod === "COD" ? "COD" : "VietQR"}
                            </span>
                          </td>
                          <td>
                            <span className={`vc-order-pill ${st.cls}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="vc-order-total-cell is-right">
                            {vnd(ord.totalAmount)}
                          </td>
                          <td className="is-right">
                            <Link
                              to={`/invoice/${encodeURIComponent(ord.orderCode)}`}
                              className="vc-order-invoice-btn"
                            >
                              {t("account.invoiceBtn")}
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2. LƯỚI 2 CỘT: HỒ SƠ THÀNH VIÊN / TÁC GIẢ & CÀI ĐẶT / BẢO MẬT */}
          <div className="vc-account-grid">
            <div className="vc-account-col">
              <div
                className="auth-card"
                style={{
                  padding: "30px 32px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <Profile />
                <div style={{ display: "grid", gap: 10, marginTop: 22 }}>
                  {user.role === "admin" && (
                    <Link
                      to="/admin"
                      className="vc-order-invoice-btn"
                      style={{ padding: "11px 16px", justifyContent: "center" }}
                    >
                      {t("account.adminConsoleBtn")}
                    </Link>
                  )}
                  <button className="btn-auth" onClick={logout}>
                    {t("account.logout")}
                  </button>
                </div>
              </div>

              <div
                className="auth-card"
                style={{
                  padding: "28px 32px",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div className="auth-header" style={{ marginBottom: 14 }}>
                  <div className="auth-badge">
                    <span className="badge-dot"></span> {t("account.articlesBadge")}
                  </div>
                  <h2
                    style={{
                      fontFamily: MONO,
                      fontSize: "1.3rem",
                      fontWeight: 700,
                      margin: "6px 0 8px",
                    }}
                  >
                    {t("account.articlesTitle")}
                  </h2>
                  <p style={{ fontSize: "0.84rem" }}>{t("account.articlesDesc")}</p>
                </div>
                <Link
                  to="/blog/create"
                  className="btn-auth"
                  style={{
                    display: "block",
                    textAlign: "center",
                    textDecoration: "none",
                    marginTop: 14,
                  }}
                >
                  {t("account.writeArticleBtn")}
                </Link>
              </div>
            </div>

            <div className="vc-account-col">
              <div className="auth-card" style={{ padding: "28px 32px" }}>
                <div className="auth-header" style={{ marginBottom: 18 }}>
                  <div className="auth-badge">
                    <span className="badge-dot"></span> {t("account.languageBadge")}
                  </div>
                  <h2
                    style={{
                      fontFamily: MONO,
                      fontSize: "1.3rem",
                      fontWeight: 700,
                      margin: "6px 0 8px",
                    }}
                  >
                    {t("account.languageTitle")}
                  </h2>
                  <p style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
                    {t("account.languageDesc")}
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: "var(--surface)",
                    padding: "16px 20px",
                    borderRadius: "12px",
                    border: "1px solid var(--border)",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: MONO,
                        fontSize: "0.88rem",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      {lang === "vi" ? (
                        <>
                          <FlagVN width={20} height={14} />
                          <span>{t("account.currentLangVi")}</span>
                        </>
                      ) : (
                        <>
                          <FlagGB width={20} height={14} />
                          <span>{t("account.currentLangEn")}</span>
                        </>
                      )}
                    </div>
                    <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: 4 }}>
                      {lang === "vi" ? "Bấm để đổi sang Tiếng Anh" : "Click to switch to Vietnamese"}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <ThemeSwitch />
                    <LanguageSwitch style={{ marginRight: 0 }} />
                  </div>
                </div>
              </div>

              <div
                className="auth-card"
                style={{
                  padding: "30px 32px",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div className="auth-header" style={{ marginBottom: 22 }}>
                    <div className="auth-badge">
                      <span className="badge-dot"></span> {t("account.securityBadge")}
                    </div>
                    <h1>{t("account.securityTitle")}</h1>
                    <p>{t("account.securityDesc")}</p>
                  </div>

                  {alertMsg && <div className={`alert ${alertType}`}>{alertMsg}</div>}
                </div>

                <form onSubmit={onSubmit} noValidate>
                  <div className="form-group">
                    <label htmlFor="currentPassword">{t("account.currentPassword")}</label>
                    <input
                      type="password"
                      id="currentPassword"
                      value={pw.current}
                      onChange={(e) => setPw({ ...pw, current: e.target.value })}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="newPassword">{t("account.newPassword")}</label>
                    <input
                      type="password"
                      id="newPassword"
                      value={pw.next}
                      onChange={(e) => setPw({ ...pw, next: e.target.value })}
                      placeholder="Tối thiểu 6 ký tự"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="confirmPassword">{t("account.confirmPassword")}</label>
                    <input
                      type="password"
                      id="confirmPassword"
                      value={pw.confirm}
                      onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                      placeholder="Nhập lại mật khẩu mới"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <button type="submit" className="btn-auth" disabled={busy}>
                    {busy ? "Đang xử lý..." : t("account.updatePasswordBtn")}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer variant="store" />
    </>
  );
}
