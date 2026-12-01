import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { useTranslation } from '../lib/i18n.jsx'
import UserAvatar from './UserAvatar.jsx'

/*
 * Global auth slot for the navbar — the reason js/auth-nav.js exists on
 * the why-list of the original project: login state is now visible on every
 * page, not only inside the login screen's .welcome-bar.
 *
 * Styling is self-contained (no dependency on the per-page variant CSS):
 * colours are inherited from the surrounding nav so it blends with the
 * store/paper/prj/auth themes alike; --accent gets a matching fallback for
 * pages whose CSS never defined it (the prj.css --accent quirk).
 */
const MONO = "'JetBrains Mono', monospace"

const linkStyle = {
  color: 'inherit',
  textDecoration: 'none',
  fontFamily: MONO,
  fontSize: '0.85rem',
  whiteSpace: 'nowrap',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
}

const logoutStyle = {
  background: 'none',
  border: '1px solid currentColor',
  opacity: 0.75,
  borderRadius: 8,
  padding: '4px 10px',
  cursor: 'pointer',
  color: 'inherit',
  fontFamily: MONO,
  fontSize: '0.72rem',
}

export default function AuthStatus() {
  const { user, logout } = useAuth()
  const { t } = useTranslation()
  const location = useLocation()
  const isBlog = location.pathname.startsWith('/blog')

  if (!user) {
    return (
      <Link to="/login" style={linkStyle}>
        {t('nav.login')}
      </Link>
    )
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: MONO,
        fontSize: '0.8rem',
        whiteSpace: 'nowrap',
      }}
    >
      {isBlog && (
        <Link
          to="/blog/create"
          title={t('blog.writeArticleBtn')}
          style={{
            ...linkStyle,
            fontSize: '0.75rem',
            background: 'var(--accent-soft)',
            border: '1px solid var(--accent-border)',
            padding: '3px 8px',
            borderRadius: '6px',
            color: 'var(--accent)',
            fontWeight: 700,
          }}
        >
          ✍️ {t('nav.writePost')}
        </Link>
      )}
      <Link to="/account" style={linkStyle}>
        <UserAvatar
          src={user.avatar}
          username={user.username}
          size={26}
          fallbackMode="initial"
        />
        <span>
          {t('nav.hi')}, <strong style={{ color: 'var(--accent)' }}>{user.username}</strong>
        </span>
      </Link>
      <button onClick={logout} style={logoutStyle}>{t('nav.logout')}</button>
    </span>
  )
}
