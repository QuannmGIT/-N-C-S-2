import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useDevice } from "../lib/device.jsx";
import { useCart } from "../lib/cart.js";
import { useTranslation } from "../lib/i18n.jsx";
import "../styles/mobile-nav.css";

export default function MobileBottomNav() {
  const { isMobile } = useDevice();
  const { pathname } = useLocation();
  const cart = useCart();
  const { lang } = useTranslation();

  const isAdminRoute = pathname.startsWith("/admin") || pathname.startsWith("/dev");

  // Tự động ẩn cả 2 thanh điều hướng trên mobile khi lướt xuống và hiện lại khi lướt lên
  useEffect(() => {
    const root = document.documentElement;
    if (!isMobile || isAdminRoute) {
      delete root.dataset.mobileNavHidden;
      return undefined;
    }

    // Luôn hiển thị lại 2 thanh khi vừa chuyển sang trang mới
    root.dataset.mobileNavHidden = "false";

    const getClampedScrollY = () => {
      const rawY = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      return Math.max(0, Math.min(rawY, maxScroll));
    };

    let anchorY = getClampedScrollY();
    let hidden = false;
    let rafId = 0;

    const updateVisibility = () => {
      rafId = 0;

      if (root.dataset.mobileDrawerOpen === "true") {
        if (hidden) {
          hidden = false;
          root.dataset.mobileNavHidden = "false";
        }
        anchorY = getClampedScrollY();
        return;
      }

      const currentY = getClampedScrollY();

      // Khi đang ở sát đầu trang, luôn hiện đầy đủ cả 2 thanh
      if (currentY <= 36) {
        if (hidden) {
          hidden = false;
          root.dataset.mobileNavHidden = "false";
        }
        anchorY = currentY;
        return;
      }

      const delta = currentY - anchorY;

      if (!hidden) {
        // Cập nhật mốc đỉnh cao nhất khi người dùng vẫn đang cuộn lên
        if (currentY < anchorY) {
          anchorY = currentY;
        } else if (delta > 10 && currentY > 64) {
          // Lướt xuống quá ngưỡng chống rung -> ẩn mượt cả 2 thanh
          hidden = true;
          root.dataset.mobileNavHidden = "true";
          anchorY = currentY;
        }
      } else {
        // Cập nhật mốc sâu nhất khi người dùng vẫn đang cuộn xuống
        if (currentY > anchorY) {
          anchorY = currentY;
        } else if (delta < -8) {
          // Lướt ngược lên -> hiện ngay cả 2 thanh
          hidden = false;
          root.dataset.mobileNavHidden = "false";
          anchorY = currentY;
        }
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateVisibility);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isMobile, isAdminRoute, pathname]);

  // Chỉ hiển thị trên giao diện Điện thoại và ẩn ở trang quản trị Admin
  if (!isMobile || isAdminRoute) return null;

  const cartCount = cart.reduce((sum, item) => sum + (item.qty || 0), 0);

  const tabs = [
    {
      key: "home",
      to: "/",
      label: lang === "vi" ? "Trang chủ" : "Home",
      active: pathname === "/",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V9.5z" />
        </svg>
      ),
    },
    {
      key: "shop",
      to: "/shop",
      label: lang === "vi" ? "Cửa hàng" : "Shop",
      active: pathname.startsWith("/shop") || pathname.startsWith("/checkout"),
      badge: cartCount > 0 ? cartCount : null,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      ),
    },
    {
      key: "blog",
      to: "/blog",
      label: "Blog",
      active: pathname.startsWith("/blog") || pathname.startsWith("/create-post"),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      ),
    },
    {
      key: "contact",
      to: "/contact",
      label: lang === "vi" ? "Liên hệ" : "Contact",
      active: pathname.startsWith("/contact"),
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="vc-mobile-bottom-nav" aria-label="Điều hướng di động">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          className={`vc-mbn-item ${tab.active ? "active" : ""}`}
        >
          <span className="vc-mbn-icon-wrap">
            {tab.icon}
            {tab.badge ? <span className="vc-mbn-badge">{tab.badge}</span> : null}
          </span>
          <span className="vc-mbn-label">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
