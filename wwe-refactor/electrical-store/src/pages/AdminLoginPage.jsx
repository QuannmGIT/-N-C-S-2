import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../lib/api.js";
import { usePageStylesheets } from "../lib/usePageStyles.js";

export default function AdminLoginPage() {
  const ready = usePageStylesheets(["/styles/variant/auth.css"]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Dev/Admin Login - VoltCore";
    api("/api/admin/me").then((res) => {
      if (res.ok && res.data.loggedIn) {
        navigate("/admin");
      }
    });
  }, [navigate]);

  if (!ready) return null;

  const showAlert = (msg, type) => {
    setAlertMsg(msg);
    setAlertType(type);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      showAlert("Vui lòng điền đầy đủ tài khoản và mật khẩu", "error");
      return;
    }

    setBusy(true);
    try {
      const res = await api("/api/admin/login", {
        username: username.trim(),
        password,
      });

      if (!res.ok) {
        showAlert(res.data?.error || "Đăng nhập thất bại", "error");
      } else {
        showAlert("Xác thực Dev/Admin thành công! Đang chuyển hướng...", "success");
        setTimeout(() => navigate("/admin"), 700);
      }
    } catch {
      showAlert("Không thể kết nối đến máy chủ", "error");
    } finally {
      setBusy(false);
    }
  };

  const ui = {
    pageBg: "var(--bg)",
    text: "var(--text)",
    muted: "var(--text-muted)",
    cardBg: "var(--card-bg)",
    cardBorder: "1px solid var(--border-strong)",
    cardShadow: "var(--shadow-card-hover)",
    accent: "var(--accent)",
    accentBar: "linear-gradient(90deg, var(--accent), var(--green))",
    badgeBg: "var(--status-ok-bg)",
    badgeBorder: "1px solid var(--status-ok-border)",
    badgeText: "var(--green)",
    inputBg: "var(--input-bg)",
    inputBorder: "1px solid var(--border-strong)",
    inputText: "var(--text)",
    btnBg: "var(--accent)",
    btnText: "var(--accent-contrast)",
    divider: "1px solid var(--border)",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background: ui.pageBg,
        color: ui.text,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "'JetBrains Mono', monospace",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          background: ui.cardBg,
          border: ui.cardBorder,
          borderRadius: "18px",
          padding: "36px 30px",
          boxShadow: ui.cardShadow,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: ui.accentBar,
          }}
        />

        <div style={{ textAlign: "center", marginBottom: "26px" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "4px 12px",
              background: ui.badgeBg,
              border: ui.badgeBorder,
              borderRadius: "20px",
              fontSize: "0.74rem",
              color: ui.badgeText,
              marginBottom: "12px",
              fontWeight: 700,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: ui.badgeText,
              }}
            />
            DEV / ADMIN PORTAL
          </div>

          <h1 style={{ fontSize: "1.6rem", fontWeight: 700, margin: "6px 0 8px", color: ui.text }}>
            VoltCore <span style={{ color: ui.accent }}>Console</span>
          </h1>
          <p style={{ fontSize: "0.82rem", color: ui.muted }}>
            Trang đăng nhập dành riêng cho Lập trình viên &amp; Quản trị viên
          </p>
        </div>

        {alertMsg && (
          <div
            className={`alert ${alertType}`}
            role="alert"
            style={{ marginBottom: "18px", fontSize: "0.82rem" }}
          >
            {alertMsg}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "16px" }}>
            <label
              htmlFor="admin-username"
              style={{
                display: "block",
                fontSize: "0.78rem",
                color: ui.muted,
                marginBottom: "6px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Admin Username / Email
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="nhập tài khoản vào đây"
              style={{
                width: "100%",
                padding: "12px 14px",
                background: ui.inputBg,
                border: ui.inputBorder,
                borderRadius: "8px",
                color: ui.inputText,
                fontSize: "0.9rem",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <div style={{ marginBottom: "26px" }}>
            <label
              htmlFor="admin-password"
              style={{
                display: "block",
                fontSize: "0.78rem",
                color: ui.muted,
                marginBottom: "6px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Admin Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: "100%",
                padding: "12px 14px",
                background: ui.inputBg,
                border: ui.inputBorder,
                borderRadius: "8px",
                color: ui.inputText,
                fontSize: "0.9rem",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
              required
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            style={{
              width: "100%",
              padding: "13px",
              background: ui.btnBg,
              border: "none",
              borderRadius: "10px",
              color: ui.btnText,
              fontWeight: 800,
              fontSize: "0.9rem",
              fontFamily: "inherit",
              cursor: busy ? "not-allowed" : "pointer",
              transition: "transform 0.15s, opacity 0.15s",
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? "Đang xác thực Console..." : "LOGIN TO DEV CONSOLE →"}
          </button>
        </form>

        <div
          style={{
            marginTop: "24px",
            textAlign: "center",
            fontSize: "0.75rem",
            color: ui.muted,
            borderTop: ui.divider,
            paddingTop: "16px",
          }}
        >
          <Link
            to="/"
            style={{ color: ui.accent, textDecoration: "none", fontWeight: 600 }}
          >
            ← Quay lại trang chủ VoltCore
          </Link>
        </div>
      </div>
    </main>
  );
}
