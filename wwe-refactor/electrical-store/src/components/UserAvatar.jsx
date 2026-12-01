import { useState } from "react";

export default function UserAvatar({
  src = "",
  username = "",
  size = 26,
  fallbackMode = "icon",
  className = "",
  style = {},
}) {
  const [failedSrc, setFailedSrc] = useState("");
  const cleanSrc = typeof src === "string" ? src.trim() : "";
  const hasValidImg = Boolean(cleanSrc) && failedSrc !== cleanSrc;

  if (hasValidImg) {
    return (
      <img
        src={cleanSrc}
        alt={username ? `Avatar ${username}` : "Avatar"}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        decoding="async"
        className={className}
        onError={() => setFailedSrc(cleanSrc)}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          display: "inline-block",
          verticalAlign: "middle",
          flexShrink: 0,
          border: "1px solid var(--border-strong)",
          background: "var(--surface)",
          ...style,
        }}
      />
    );
  }

  if (fallbackMode === "initial") {
    return (
      <span
        aria-hidden="true"
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          background: "var(--accent-soft)",
          border: "1px solid var(--accent-border)",
          color: "var(--accent)",
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: Math.max(11, Math.round(size * 0.44)),
          fontWeight: 800,
          ...style,
        }}
      >
        {(username || "U").slice(0, 1).toUpperCase()}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        padding: Math.max(3, Math.round(size * 0.16)),
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        background: "var(--surface)",
        border: "1px solid var(--border)",
        ...style,
      }}
    >
      <img
        src="/assets/icons/userlogo.svg"
        alt=""
        style={{ width: "100%", height: "100%", objectFit: "contain" }}
      />
    </span>
  );
}
