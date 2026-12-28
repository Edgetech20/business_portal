/** The person who is logged in, drawn in the style of the workers in the scenes. */
export const Avatar = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={`rounded-full ${className}`} aria-hidden="true">
    <path d="M0 0H48V48H0Z" fill="#a9dafa" />
    <circle cx={24} cy={26} r={18} fill="#d6eefe" />
    <path d="M5 48C5 38 13 34.5 24 34.5S43 38 43 48Z" fill="#2865ae" />
    <path d="M12 36.5L15.5 35.600L17 48H12.500ZM36 36.500L32.5 35.600L31 48H35.500Z" fill="#ffc93c" />
    <path d="M17.5 34.500L24 42L30.5 34.500L27 32H21Z" fill="#ffffff" />
    <path d="M20.5 29H27.500V34.500Q24 38 20.5 34.500Z" fill="#c98a5e" />
    <path d="M15.5 20H32.500V24C32.5 29.5 28.5 33 24 33S15.5 29.5 15.5 24Z" fill="#e0a578" />
    <circle cx={20.5} cy={24.2} r={1.2} fill="#1c2736" /><circle cx={27.5} cy={24.2} r={1.2} fill="#1c2736" />
    <path d="M20.8 28Q24 30.6 27.2 28" fill="none" stroke="#1c2736" strokeWidth={1.3} strokeLinecap="round" />
    <path d="M13.5 19C13.5 11 18 7.5 24 7.500S34.5 11 34.5 19Z" fill="#ffc93c" />
    <path d="M21.5 6.500H26.500V19H21.500Z" fill="#ffdf7e" />
    <path d="M12.5 18H35.500A1.6 1.6 0 0 1 35.5 21.200H12.500A1.6 1.6 0 0 1 12.5 18Z" fill="#f2a33a" />
  </svg>
);
