export function FlagVN({ width = 18, height = 13 }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 60 40"
      aria-hidden="true"
      style={{
        borderRadius: 3,
        overflow: "hidden",
        display: "inline-block",
        verticalAlign: "middle",
        flexShrink: 0,
        boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.38), 0 1px 2px rgba(0, 0, 0, 0.18)",
      }}
    >
      <rect width="60" height="40" fill="#DA251D" />
      <polygon
        fill="#FFFE00"
        points="30,8.5 32.7,16.8 41.4,16.8 34.4,21.9 37.1,30.2 30,25.1 22.9,30.2 25.6,21.9 18.6,16.8 27.3,16.8"
      />
    </svg>
  );
}

export function FlagGB({ width = 18, height = 13 }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 60 40"
      aria-hidden="true"
      style={{
        borderRadius: 3,
        overflow: "hidden",
        display: "inline-block",
        verticalAlign: "middle",
        flexShrink: 0,
        boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.38), 0 1px 2px rgba(0, 0, 0, 0.18)",
      }}
    >
      <rect width="60" height="40" fill="#012169" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" strokeWidth="7.5" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="4.2" />
      <path d="M30,0 V40 M0,20 H60" stroke="#FFFFFF" strokeWidth="12.5" />
      <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="7.5" />
    </svg>
  );
}
