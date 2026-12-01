import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";

export default function SignupPage() {
  const ready = usePageStylesheets(["/styles/variant/auth.css"]);
  const { setUser } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [alertMsg, setAlertMsg] = useState(null);
  const [alertType, setAlertType] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const showAlert = (msg, type) => {
    setAlertMsg(msg);
    setAlertType(type);
  };

  useEffect(() => {
    document.title = "Đăng ký - VoltCore";
  }, []);

  if (!ready) return null;

  const onSubmit = async (e) => {
    e.preventDefault();

    const cleanUser = username.trim();
    const cleanEmail = email.trim();

    if (cleanUser.length < 3)
      return showAlert("Tên đăng nhập phải có ít nhất 3 ký tự", "error");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
      return showAlert("Email không hợp lệ", "error");
    if (password.length < 6)
      return showAlert("Mật khẩu phải có ít nhất 6 ký tự", "error");
    if (password !== confirmPassword)
      return showAlert("Mật khẩu xác nhận không khớp", "error");

    setBusy(true);
    try {
      const res = await api("/api/auth/signup", {
        username: cleanUser,
        email: cleanEmail,
        password,
        confirmPassword,
      });
      if (!res.ok) {
        showAlert(res.data.error || "Đăng ký thất bại", "error");
      } else {
        setUser({
          id: res.data.id || null,
          username: res.data.username || cleanUser,
          email: res.data.email || cleanEmail,
          role: res.data.role || "customer",
        });
        showAlert("Đăng ký thành công! Đang chuyển hướng...", "success");
        setTimeout(() => navigate("/"), 700);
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
        links={[]}
        showAuth={false}
        right={
          <>
            <Link to="/">Home</Link>
            <Link to="/shop">Products</Link>
            <Link to="/signup" className="active">
              Sign up
            </Link>
          </>
        }
      />

      <main className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-header">
            <h1>
              Create <span>Account</span>
            </h1>
            <p>Tạo tài khoản để mua sắm, theo dõi đơn hàng và đăng bài chia sẻ</p>
          </div>

          {alertMsg && (
            <div className={`alert ${alertType}`} role="alert">
              {alertMsg}
            </div>
          )}

          <form id="signupForm" onSubmit={onSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="username">Tên đăng nhập</label>
              <input
                type="text"
                id="username"
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Tối thiểu 3 ký tự"
                autoComplete="username"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@email.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="password">Mật khẩu</label>
              <input
                type="password"
                id="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete="new-password"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="confirmPassword">Xác nhận mật khẩu</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                autoComplete="new-password"
                required
              />
            </div>
            <button type="submit" className="btn-auth" disabled={busy}>
              {busy ? "Đang xử lý..." : "Đăng ký →"}
            </button>
          </form>

          <div className="auth-switch">
            Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
          </div>
        </div>
      </main>

      <Footer variant="auth" />
    </>
  );
}
