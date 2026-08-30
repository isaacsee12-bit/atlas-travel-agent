// Custom TripGuard AI identity + inline icon set.
// All icons are hand-drawn SVG: no external icon dependency, no brand logos.

export function Logo({ size = 40 }) {
  // Concept: a shield (protection) containing an ascending route arc
  // that ends in a paper-plane / flight mark (flight + routing).
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" role="img" aria-label="TripGuard AI logo">
      <path
        d="M24 3.5 41 10v12.2c0 10.4-6.8 18.4-17 22.3C13.8 40.6 7 32.6 7 22.2V10L24 3.5Z"
        fill="url(#tg-shield)"
      />
      <path
        d="M24 3.5 41 10v12.2c0 10.4-6.8 18.4-17 22.3C13.8 40.6 7 32.6 7 22.2V10L24 3.5Z"
        stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1"
      />
      <path
        d="M13 31.5c6.5 1 15-1.2 19.5-9"
        stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="0.1 5"
      />
      <path
        d="M30.6 13.2l6.2 2.4-4.4 5.1-2.6-.9-1.9 3.4-1.6-1 1.1-2.9-2.4-1.5 5.6-4.6Z"
        fill="#ffffff"
      />
      <defs>
        <linearGradient id="tg-shield" x1="7" y1="4" x2="41" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2f6bff" />
          <stop offset="1" stopColor="#0d9488" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const strokeProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

export const IconAlert = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <path d="M12 3.5 22 20H2L12 3.5Z" />
    <path d="M12 10v4.2" />
    <circle cx="12" cy="17" r="0.4" fill="currentColor" />
  </svg>
);

export const IconPlane = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <path d="M10.5 13.5 3 11l1.5-2 6 .8L15 4.5c.8-.8 2.2-.9 3-.1.8.8.7 2.2-.1 3l-5.3 4.5.8 6-2 1.5-2.4-6Z" />
  </svg>
);

export const IconArrowRight = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <path d="M4 12h15" />
    <path d="m13 6 6 6-6 6" />
  </svg>
);

export const IconClock = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const IconCheck = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps} strokeWidth={2.4}>
    <path d="m4.5 12.5 5 5 10-11" />
  </svg>
);

export const IconCross = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps} strokeWidth={2.4}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const IconRefresh = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <path d="M20 11a8 8 0 1 0-2.3 6.3" />
    <path d="M20 5v6h-6" />
  </svg>
);

export const IconSpark = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
  </svg>
);

export const IconTarget = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="0.8" fill="currentColor" />
  </svg>
);

export const IconRoute = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <circle cx="5.5" cy="18.5" r="2.5" />
    <circle cx="18.5" cy="5.5" r="2.5" />
    <path d="M8 17c6 1 10-2 9.4-8.6" strokeDasharray="0.1 4" />
  </svg>
);

export const IconShield = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...strokeProps}>
    <path d="M12 2.8 20 6v6.1c0 4.9-3.2 8.7-8 10.4C7.2 20.8 4 17 4 12.1V6l8-3.2Z" />
    <path d="m8.8 11.8 2.3 2.3 4.2-4.6" />
  </svg>
);
