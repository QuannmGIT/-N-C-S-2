import { useTheme } from "../lib/theme.jsx";
import { useTranslation } from "../lib/i18n.jsx";

export default function ThemeSwitch({ compact = false, style = {} }) {
  const { theme, toggleTheme } = useTheme();
  const { lang } = useTranslation();
  const isLight = theme === "light";

  const titleText =
    lang === "vi"
      ? isLight
        ? "Chuyển sang giao diện Tối"
        : "Chuyển sang giao diện Sáng"
      : isLight
      ? "Switch to Dark mode"
      : "Switch to Light mode";

  const labelText =
    lang === "vi"
      ? isLight
        ? "Sáng"
        : "Tối"
      : isLight
      ? "Light"
      : "Dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={titleText}
      aria-label={titleText}
      className="vc-theme-switch"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: compact ? "0px" : "6px",
        height: compact ? "36px" : "34px",
        width: compact ? "36px" : "auto",
        padding: compact ? "0" : "0 12px",
        borderRadius: compact ? "10px" : "20px",
        border: "1px solid var(--border-strong)",
        background: "var(--tag-bg)",
        color: "var(--text)",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: "0.75rem",
        fontWeight: 700,
        cursor: "pointer",
        flexShrink: 0,
        transition: "all 0.2s ease",
        ...style,
      }}
    >
      <span style={{ fontSize: compact ? "0.95rem" : "0.88rem", lineHeight: 1 }}>
        {isLight ? "☀️" : "🌙"}
      </span>
      {!compact && <span>{labelText}</span>}
    </button>
  );
}
