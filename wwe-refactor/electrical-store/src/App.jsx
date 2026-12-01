import { useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider } from './lib/auth.jsx'
import { ToastProvider } from './lib/toast.jsx'
import { LanguageProvider } from './lib/i18n.jsx'
import { DeviceProvider } from './lib/device.jsx'
import { ThemeProvider } from './lib/theme.jsx'
import MobileBottomNav from './components/MobileBottomNav.jsx'
import HomePage from './pages/HomePage.jsx'

// Route-level code splitting: keeps initial bundle small & excludes 4,600-line Admin Console from customer traffic
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'))
const ShopPage = lazy(() => import('./pages/ShopPage.jsx'))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage.jsx'))
const PaymentInvoicePage = lazy(() => import('./pages/PaymentInvoicePage.jsx'))
const BlogPage = lazy(() => import('./pages/BlogPage.jsx'))
const PostPage = lazy(() => import('./pages/PostPage.jsx'))
const CreatePostPage = lazy(() => import('./pages/CreatePostPage.jsx'))
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const SignupPage = lazy(() => import('./pages/SignupPage.jsx'))
const AccountPage = lazy(() => import('./pages/AccountPage.jsx'))
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage.jsx'))
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'))

function ScrollManager() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    if (hash === '#contact-section') {
      navigate('/contact', { replace: true })
      return
    }
    if (hash) {
      const timer = setTimeout(() => {
        const el = document.querySelector(hash)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      }, 350)
      return () => clearTimeout(timer)
    }
    window.scrollTo(0, 0)
  }, [pathname, hash, navigate])
  return null
}

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '60vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '0.85rem',
        color: 'var(--text-muted)',
      }}
    >
      Đang tải trang...
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <DeviceProvider>
        <LanguageProvider>
          <AuthProvider>
            <ToastProvider>
              <ScrollManager />
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/shop" element={<ShopPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/payment/:orderCode" element={<PaymentInvoicePage />} />
                  <Route path="/invoice/:orderCode" element={<PaymentInvoicePage />} />
                  <Route path="/blog" element={<BlogPage />} />
                  <Route path="/blog/create" element={<CreatePostPage />} />
                  <Route path="/create-post" element={<CreatePostPage />} />
                  <Route path="/blog/:slug" element={<PostPage />} />
                  <Route path="/projects" element={<Navigate to="/blog" replace />} />
                  <Route path="/project.html" element={<Navigate to="/blog" replace />} />
                  <Route path="/boards" element={<Navigate to="/blog" replace />} />
                  <Route path="/boards.html" element={<Navigate to="/blog" replace />} />
                  <Route path="/forum" element={<Navigate to="/blog" replace />} />
                  <Route path="/forum.html" element={<Navigate to="/blog" replace />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/account" element={<AccountPage />} />
                  {/* Dedicated Dev/Admin Console Routes */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/dev/login" element={<AdminLoginPage />} />
                  <Route path="/admin" element={<AdminDashboardPage />} />
                  <Route path="/dev" element={<AdminDashboardPage />} />
                  <Route path="/admin/blog" element={<AdminDashboardPage defaultTab="articles" />} />
                  <Route path="/dev/blog" element={<AdminDashboardPage defaultTab="articles" />} />
                  <Route path="/admin/revenue" element={<AdminDashboardPage defaultTab="revenue" />} />
                  <Route path="/dev/revenue" element={<AdminDashboardPage defaultTab="revenue" />} />
                  <Route path="/admin/contacts" element={<AdminDashboardPage defaultTab="contacts" />} />
                  <Route path="/dev/contacts" element={<AdminDashboardPage defaultTab="contacts" />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
              <MobileBottomNav />
            </ToastProvider>
          </AuthProvider>
        </LanguageProvider>
      </DeviceProvider>
    </ThemeProvider>
  )
}
