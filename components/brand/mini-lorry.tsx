/** A small lorry for thin roads, such as a line that shows progress. */
export const MiniLorry = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => (
  <svg viewBox="0 0 64 26" className={className} style={style} aria-hidden="true">
    <rect x={1} y={2} width={42} height={17} rx={1.5} fill="#ffffff" stroke="#1d3557" strokeWidth={1.4} />
    <path d="M32 2.700L38 2.700L33 18.300H27Z" fill="#6bc0ff" />
    <path d="M45 5H54Q57 5 58.5 9L60 13Q62 13.5 62 15.500V20H45Z" fill="#3276c8" stroke="#1d3557" strokeWidth={1.2} />
    <path d="M50 7.500H54Q55.5 7.5 56.3 10L57 12.500H50Z" fill="#dff0ff" />
    <path d="M2 20H62" stroke="#1d3557" strokeWidth={2} />
    {[9, 17, 38, 53].map((x) => <g key={x}><circle cx={x} cy={21.5} r={3.9} fill="#1c2736" /><circle cx={x} cy={21.5} r={1.5} fill="#c6d5e2" /></g>)}
  </svg>
);
