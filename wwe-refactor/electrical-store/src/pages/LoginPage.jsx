import { useEffect, useState, useRef, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";

function sanitizeNextPath(rawNext) {
  if (
    typeof rawNext === "string" &&
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//")
  ) {
    return rawNext;
  }
  return "/";
}

export default function LoginPage() {
  const ready = usePageStylesheets(["/styles/variant/auth.css"]);
  const { user, setUser, logout } = useAuth();
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [alertMsg, setAlertMsg] = useState(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    return err || null;
  });
  const [alertType, setAlertType] = useState(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    return err ? "error" : "";
  });
  const [busy, setBusy] = useState(false);

  // Google Identity Services (Web-direct Popup — không chuyển hướng về localhost)
  const [googleClientId, setGoogleClientId] = useState("");
  const [showConfigModal, setShowConfigModal] = useState(false);
  const tokenClientRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();
  const next = sanitizeNextPath(location.state?.next);

  const showAlert = useCallback((msg, type) => {
    setAlertMsg(msg);
    setAlertType(type);
  }, []);

  const completeGoogleLogin = useCallback(
    async (payload) => {
      setBusy(true);
      try {
        const authRes = await api("/api/auth/google", payload);
        if (authRes.ok) {
          setUser({
            id: authRes.data.id || null,
            username: authRes.data.username,
            email: authRes.data.email,
            role: authRes.data.role || "customer",
            avatar: authRes.data.avatar || "",
          });
          showAlert(
            `Đăng nhập Google thành công! Chào mừng @${authRes.data.username}`,
            "success"
          );
          setTimeout(() => navigate(next), 650);
        } else {
          showAlert(
            authRes.data?.error || "Đăng nhập Google thất bại",
            "error"
          );
        }
      } catch {
        showAlert("Không thể kết nối đến máy chủ", "error");
      } finally {
        setBusy(false);
      }
    },
    [navigate, next, setUser, showAlert]
  );

  useEffect(() => {
    document.title = "Đăng nhập - VoltCore";

    const searchParams = new URLSearchParams(window.location.search);
    const googleLoginStatus = searchParams.get("google_login");
    const authError = searchParams.get("error");

    if (googleLoginStatus === "success") {
      window.history.replaceState({}, "", window.location.pathname);
      api("/api/auth/me").then((res) => {
        if (res.ok && res.data?.loggedIn) {
          setUser({
            id: res.data.id || null,
            username: res.data.username,
            email: res.data.email,
            role: res.data.role || "customer",
            avatar: res.data.avatar || "",
          });
          showAlert(
            `Đăng nhập Google thành công! Chào mừng @${res.data.username}`,
            "success"
          );
          setTimeout(() => navigate(next), 700);
        }
      });
    } else if (authError) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    api("/api/auth/google/config").then((res) => {
      if (res.ok && res.data?.configured && res.data?.clientId) {
        setGoogleClientId(res.data.clientId);
      }
    });
  }, [navigate, next, setUser, showAlert]);

  // Khởi tạo Google Identity Services Popup trực tiếp trên web hiện tại
  useEffect(() => {
    if (!googleClientId) return;

    let attempts = 0;
    const setupGsi = () => {
      if (window.google?.accounts?.oauth2) {
        tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: "openid email profile",
          prompt: "select_account",
          callback: (tokenResponse) => {
            if (tokenResponse?.access_token) {
              completeGoogleLogin({ accessToken: tokenResponse.access_token });
            } else if (tokenResponse?.error) {
              showAlert(
                "Không hoàn tất chọn tài khoản Google. Vui lòng thử lại.",
                "error"
              );
            }
          },
          error_callback: (err) => {
            if (err?.type === "popup_closed") return;
            // Nếu trình duyệt chặn popup, tự động dùng luồng chuyển hướng động cùng tên miền
            window.location.assign("/api/auth/google");
          },
        });
      }

      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          ux_mode: "popup",
          callback: (response) => {
            if (response?.credential) {
              completeGoogleLogin({ credential: response.credential });
            }
          },
        });
      }
    };

    setupGsi();
    const pollId = setInterval(() => {
      attempts += 1;
      if (tokenClientRef.current || attempts > 20) {
        clearInterval(pollId);
        return;
      }
      setupGsi();
    }, 350);

    return () => clearInterval(pollId);
  }, [googleClientId, completeGoogleLogin, showAlert]);

  // Đóng modal hướng dẫn bằng phím Escape
  useEffect(() => {
    if (!showConfigModal) return;
    const onKey = (e) => {
      if (e.key === "Escape") setShowConfigModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showConfigModal]);

  if (!ready) return null;

  const onGoogleBtnClick = () => {
    if (!googleClientId) {
      setShowConfigModal(true);
      return;
    }

    // Ưu tiên mở cửa sổ chọn tài khoản Google trực tiếp ngay trên trang web hiện tại (không redirect sang trang khác / không về localhost)
    if (tokenClientRef.current) {
      tokenClientRef.current.requestAccessToken({ prompt: "select_account" });
      return;
    }

    if (window.google?.accounts?.oauth2) {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "openid email profile",
        callback: (tokenResponse) => {
          if (tokenResponse?.access_token) {
            completeGoogleLogin({ accessToken: tokenResponse.access_token });
          }
        },
      });
      tokenClientRef.current = client;
      client.requestAccessToken({ prompt: "select_account" });
      return;
    }

    // Dự phòng khi thư viện gsi/client bị chặn mạng: chuyển hướng theo đúng tên miền hiện tại của trình duyệt
    setBusy(true);
    window.location.assign("/api/auth/google");
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!usernameInput.trim() || !passwordInput) {
      showAlert("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu", "error");
      return;
    }

    setBusy(true);
    try {
      const res = await api("/api/auth/login", {
        username: usernameInput.trim(),
        password: passwordInput,
      });
      if (!res.ok) {
        showAlert(res.data.error || "Đăng nhập thất bại", "error");
      } else {
        setUser({
          id: res.data.id || null,
          username: res.data.username,
          email: res.data.email || "",
          role: res.data.role || "customer",
          avatar: res.data.avatar || "",
        });
        showAlert("Đăng nhập thành công! Đang chuyển hướng...", "success");
        setTimeout(() => navigate(next), 650);
      }
    } catch {
      showAlert("Không thể kết nối server", "error");
    } finally {
      setBusy(false);
    }
  };

  const currentOrigin =
    typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <div className={`welcome-bar${user ? " show" : ""}`}>
        Xin chào, <strong>{user?.username}</strong>
        <button type="button" onClick={logout}>
          Đăng xuất
        </button>
      </div>

      <Navbar
        logo="icon"
        links={[]}
        showAuth={false}
        right={
          <>
            <Link to="/">Home</Link>
            <Link to="/shop">Products</Link>
            <Link to="/login" className="active">
              Login
            </Link>
          </>
        }
      />

      <main className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-header">
            <h1>
              Welcome <span>Back</span>
            </h1>
            <p>
              Đăng nhập để tiếp tục mua sắm linh kiện và chia sẻ bài viết tại VoltCore
            </p>
          </div>

          {alertMsg && (
            <div className={`alert ${alertType}`} role="alert">
              {alertMsg}
            </div>
          )}

          <form id="loginForm" onSubmit={onSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="username">Tên đăng nhập hoặc Email</label>
              <input
                type="text"
                id="username"
                name="username"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="vd: nguyenvanA"
                autoComplete="username"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="password">Mật khẩu</label>
              <input
                type="password"
                id="password"
                name="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>
            <button type="submit" className="btn-auth" disabled={busy}>
              {busy ? "Đang xử lý..." : "Đăng nhập →"}
            </button>
          </form>

          <div className="divider">
            <span>hoặc</span>
          </div>

          <button
            type="button"
            className="btn-google"
            onClick={onGoogleBtnClick}
            disabled={busy}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Đăng nhập trực tiếp bằng Google</span>
          </button>

          <div className="auth-switch">
            Chưa có tài khoản? <Link to="/signup">Đăng ký ngay</Link>
          </div>
        </div>
      </main>

      {showConfigModal && (
        <div
          className="google-oauth-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Cấu hình Google OAuth"
          onClick={() => setShowConfigModal(false)}
        >
          <div
            className="google-oauth-card"
            style={{ maxWidth: 540, padding: "28px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              style={{
                fontSize: "1.2rem",
                color: "var(--callout-text)",
                fontWeight: 600,
                marginBottom: 12,
              }}
            >
              Cấu hình Google OAuth trên tên miền web
            </h2>
            <p
              style={{
                fontSize: "0.86rem",
                color: "var(--callout-muted)",
                lineHeight: 1.6,
                marginBottom: 14,
              }}
            >
              Vui lòng điền <code>GOOGLE_CLIENT_ID</code> trong <code>server/.env</code> và thêm địa chỉ web hiện tại vào mục{" "}
              <strong>Authorized JavaScript origins</strong> trên Google Cloud Console:
            </p>
            <div
              style={{
                background: "rgba(0,0,0,0.4)",
                border: "1px solid var(--callout-input-border)",
                borderRadius: 8,
                padding: "12px 16px",
                marginBottom: 16,
                fontSize: "0.82rem",
                color: "var(--status-info)",
                lineHeight: 1.6,
                wordBreak: "break-all",
              }}
            >
              <div>
                Origin: <code>{currentOrigin}</code>
              </div>
              <div>
                Redirect URI: <code>{currentOrigin}/api/auth/google/callback</code>
              </div>
            </div>

            <div className="google-oauth-actions" style={{ marginTop: 20 }}>
              <button
                type="button"
                className="google-btn-cancel"
                onClick={() => setShowConfigModal(false)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer variant="auth" />
    </>
  );
}
