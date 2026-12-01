import { useLanguage } from '../lib/i18n.jsx';
import { FlagVN, FlagGB } from './FlagIcons.jsx';

export default function LanguageSwitch({ className = '', style = {} }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`lang-switch-wrap ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: 'rgba(128, 128, 128, 0.12)',
        border: '1px solid rgba(128, 128, 128, 0.25)',
        borderRadius: '20px',
        padding: '2px',
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        fontSize: '0.74rem',
        fontWeight: 700,
        letterSpacing: '0.02em',
        userSelect: 'none',
        marginRight: '12px',
        backdropFilter: 'blur(6px)',
        transition: 'all 0.2s ease',
        ...style,
      }}
    >
      <button
        type="button"
        onClick={() => setLang('vi')}
        title="Chuyển sang Tiếng Việt"
        style={{
          border: 'none',
          outline: 'none',
          cursor: 'pointer',
          padding: '4px 10px',
          borderRadius: '16px',
          background: lang === 'vi' ? 'var(--accent)' : 'transparent',
          color: lang === 'vi' ? 'var(--accent-contrast)' : 'inherit',
          fontWeight: lang === 'vi' ? 800 : 500,
          opacity: lang === 'vi' ? 1 : 0.72,
          transition: 'all 0.18s ease-in-out',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          lineHeight: 1,
        }}
      >
        <FlagVN width={17} height={12} />
        <span>VI</span>
      </button>

      <button
        type="button"
        onClick={() => setLang('en')}
        title="Switch to English"
        style={{
          border: 'none',
          outline: 'none',
          cursor: 'pointer',
          padding: '4px 10px',
          borderRadius: '16px',
          background: lang === 'en' ? 'var(--accent)' : 'transparent',
          color: lang === 'en' ? 'var(--accent-contrast)' : 'inherit',
          fontWeight: lang === 'en' ? 800 : 500,
          opacity: lang === 'en' ? 1 : 0.72,
          transition: 'all 0.18s ease-in-out',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          lineHeight: 1,
        }}
      >
        <FlagGB width={17} height={12} />
        <span>EN</span>
      </button>
    </div>
  );
}
