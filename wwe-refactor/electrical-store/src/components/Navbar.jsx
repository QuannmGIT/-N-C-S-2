import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Logo from './Logo.jsx'
import AuthStatus from './AuthStatus.jsx'
import LanguageSwitch from './LanguageSwitch.jsx'
import ThemeSwitch from './ThemeSwitch.jsx'
import UserAvatar from './UserAvatar.jsx'
import { useTranslation } from '../lib/i18n.jsx'
import { useDevice } from '../lib/device.jsx'
import { useAuth } from '../lib/auth.jsx'
import { useCart } from '../lib/cart.js'
import '../styles/mobile-nav.css'

const LABEL_KEY_MAP = {
  Home: 'nav.home',
  Products: 'nav.products',
  Shop: 'nav.shop',
  Categories: 'nav.categories',
  Blog: 'nav.blog',
  Contact: 'nav.contact',
  'Trang chủ': 'nav.home',
  'Sản phẩm': 'nav.products',
  'Cửa hàng': 'nav.shop',
  'Danh mục': 'nav.categories',
  'Liên hệ': 'nav.contact',
}

function NavLink({ to, active, children, style }) {
  if (to.startsWith('#')) {
    return (
      <a href={to} className={active ? 'active' : undefined} style={style}>
        {children}
      </a>
    )
  }
  return (
    <Link to={to} className={active ? 'active' : undefined} style={style}>
      {children}
    </Link>
  )
}

/**
 * Giao diện Header & Menu Drawer dành riêng cho Điện thoại (Mobile UI)
 */
function MobileNavbar({ logo, logoHref, links, right }) {
  const { t, lang } = useTranslation()
  const { user, logout } = useAuth()
  const cart = useCart()
  const { pathname } = useLocation()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [prevPath, setPrevPath] = useState(pathname)

  // Tự động đóng menu khi chuyển trang mà không gọi setState trong useEffect
  if (pathname !== prevPath) {
    setPrevPath(pathname)
    if (drawerOpen) setDrawerOpen(false)
  }

  useEffect(() => {
    const root = document.documentElement
    root.dataset.mobileDrawerOpen = drawerOpen ? 'true' : 'false'
    if (drawerOpen) {
      root.dataset.mobileNavHidden = 'false'
    }
    return () => {
      delete root.dataset.mobileDrawerOpen
    }
  }, [drawerOpen])

  const cartCount = cart.reduce((sum, item) => sum + (item.qty || 0), 0)

  return (
    <>
      <nav className="vc-mobile-navbar">
        <Logo variant={logo} href={logoHref} />

        <div className="vc-mobile-nav-actions">
          {pathname === '/shop' && right ? (
            right
          ) : (
            <Link
              to="/shop?cart=open"
              className="vc-mobile-cart-pill"
              title={t('nav.cart')}
            >
              <span>🛒</span>
              <span className="vc-mobile-cart-count">{cartCount}</span>
            </Link>
          )}

          <button
            type="button"
            className="vc-mobile-menu-btn"
            aria-label="Mở menu điều hướng"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
          >
            {drawerOpen ? '✕' : '☰'}
          </button>
        </div>
      </nav>

      {/* Lớp phủ và Ngăn kéo Menu Điện thoại */}
      {drawerOpen && (
        <div
          className="vc-mobile-drawer-overlay"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="vc-mobile-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Đầu ngăn kéo */}
            <div className="vc-md-header">
              <div className="vc-md-brand">
                <span className="vc-md-dot" />
                <span>VOLTCORE</span>
              </div>
              <button
                type="button"
                className="vc-md-close"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng menu"
              >
                ✕
              </button>
            </div>

            {/* Thẻ Tài khoản người dùng */}
            <div className="vc-md-user-card">
              {user ? (
                <>
                  <div className="vc-md-user-info">
                    {user.avatar ? (
                      <UserAvatar
                        src={user.avatar}
                        username={user.username}
                        size={40}
                        fallbackMode="initial"
                      />
                    ) : (
                      <div className="vc-md-avatar">
                        {(user.username || 'U').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="vc-md-user-text">
                      <div className="vc-md-greeting">
                        {t('nav.hi')}, <strong>{user.username}</strong>
                      </div>
                      <div className="vc-md-email">{user.email || 'Thành viên VoltCore'}</div>
                    </div>
                  </div>
                  <div className="vc-md-user-btns">
                    <Link
                      to="/account"
                      className="vc-md-btn-primary"
                      onClick={() => setDrawerOpen(false)}
                    >
                      👤 {lang === 'vi' ? 'Tài khoản' : 'Account'}
                    </Link>
                    <Link
                      to="/blog/create"
                      className="vc-md-btn-accent"
                      onClick={() => setDrawerOpen(false)}
                    >
                      ✍️ {t('nav.writePost')}
                    </Link>
                    <button
                      type="button"
                      className="vc-md-btn-ghost"
                      onClick={() => {
                        logout()
                        setDrawerOpen(false)
                      }}
                    >
                      {t('nav.logout')}
                    </button>
                  </div>
                </>
              ) : (
                <div className="vc-md-guest-box">
                  <div className="vc-md-guest-title">
                    {lang === 'vi'
                      ? 'Đăng nhập để mua linh kiện & viết bài kỹ thuật'
                      : 'Sign in to shop & write tech articles'}
                  </div>
                  <div className="vc-md-guest-actions">
                    <Link
                      to="/login"
                      className="vc-md-btn-accent"
                      onClick={() => setDrawerOpen(false)}
                    >
                      {t('nav.login')} →
                    </Link>
                    <Link
                      to="/signup"
                      className="vc-md-btn-primary"
                      onClick={() => setDrawerOpen(false)}
                    >
                      {lang === 'vi' ? 'Đăng ký' : 'Sign up'}
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Danh sách điều hướng chính */}
            <div className="vc-md-nav-list">
              {links.map((l) => {
                const text = LABEL_KEY_MAP[l.label] ? t(LABEL_KEY_MAP[l.label]) : l.label

                return (
                  <NavLink
                    key={l.label}
                    to={l.to}
                    active={l.active}
                    style={{ textDecoration: 'none' }}
                  >
                    <div
                      className={`vc-md-link-item ${l.active ? 'active' : ''}`}
                      onClick={() => setDrawerOpen(false)}
                    >
                      <span>{text}</span>
                      <span className="vc-md-arrow">›</span>
                    </div>
                  </NavLink>
                )
              })}

              <Link
                to="/shop"
                className={`vc-md-link-item ${pathname === '/shop' ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <span>🛍️ {t('nav.shop')}</span>
                <span className="vc-md-arrow">›</span>
              </Link>

              <Link
                to="/checkout"
                className={`vc-md-link-item ${pathname === '/checkout' ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <span>💳 {t('cart.checkout')} ({cartCount})</span>
                <span className="vc-md-arrow">›</span>
              </Link>
            </div>

            {/* Chân ngăn kéo: Chuyển đổi Sáng/Tối & Ngôn ngữ */}
            <div className="vc-md-footer" style={{ gap: '8px', flexWrap: 'wrap' }}>
              <ThemeSwitch />
              <LanguageSwitch style={{ marginRight: 0 }} />
            </div>
          </aside>
        </div>
      )}
    </>
  )
}

/**
 * Tự động nhận diện thiết bị:
 * - Khi là Điện thoại (isMobile = true): Hiển thị bộ giao diện MobileNavbar + Drawer riêng biệt.
 * - Khi là Laptop (isMobile = false): Hiển thị giao diện thanh ngang Laptop chuẩn.
 */
export default function Navbar({ logo = 'mark', links = [], right = null, logoHref = '/', showAuth = true, showLang = false, showTheme = true }) {
  const { t } = useTranslation()
  const { isMobile } = useDevice()

  if (isMobile) {
    return (
      <MobileNavbar
        logo={logo}
        logoHref={logoHref}
        links={links}
        right={right}
      />
    )
  }

  return (
    <nav>
      <Logo variant={logo} href={logoHref} />
      <ul className="nav-links">
        {links.map((l) => {
          const text = LABEL_KEY_MAP[l.label] ? t(LABEL_KEY_MAP[l.label]) : l.label

          return (
            <li key={l.label}>
              <NavLink to={l.to} active={l.active}>
                {text}
              </NavLink>
            </li>
          )
        })}
      </ul>
      <div className="nav-right" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {right}
        {showTheme ? <ThemeSwitch /> : null}
        {showLang ? <LanguageSwitch /> : null}
        {showAuth ? <AuthStatus /> : null}
      </div>
    </nav>
  )
}
