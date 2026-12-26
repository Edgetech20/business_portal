const DARK = "var(--color-ink-body)";
const RIBS = Array.from({ length: 21 }, (_, i) => 50 + i * 30);
const LUGS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

function Wheel({ cx }: { cx: number }) {
  return (
    <g>
      <circle cx={cx} cy={260} r={30} fill={DARK} />
      <circle cx={cx} cy={260} r={25} fill="none" stroke="var(--color-ink-meta)" strokeWidth={1.5} />
      <g className="truck-wheel">
        <circle cx={cx} cy={260} r={18} fill="url(#rim)" />
        {LUGS.map((a) => (
          <circle key={a} cx={(cx + 12.5 * Math.cos(a)).toFixed(2)} cy={(260 + 12.5 * Math.sin(a)).toFixed(2)} r={2.6} fill={DARK} />
        ))}
        <circle cx={cx} cy={260} r={6.5} fill="var(--color-steel-4)" />
        <circle cx={cx} cy={260} r={3} fill={DARK} />
      </g>
    </g>
  );
}

/** Articulated lorry in Joy Guru livery. Decorative; wheel and body motion is in globals.css. */
export function Truck({ className = "", line = "TRANSPORT & TRADING", flip }: { className?: string; /** Under the name on the trailer. */ line?: string; /** Faces left, with the lettering still readable. */ flip?: boolean }) {
  return (
    <svg viewBox="0 0 950 296" className={`overflow-visible ${flip ? "-scale-x-100" : ""} ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="box" x2="0" y2="1">
          <stop stopColor="var(--color-canvas)" />
          <stop offset="1" stopColor="var(--color-steel-1)" />
        </linearGradient>
        <linearGradient id="cab" x2="0" y2="1">
          <stop stopColor="var(--color-primary)" />
          <stop offset="1" stopColor="var(--color-navy)" />
        </linearGradient>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="var(--color-ink-list)" />
          <stop offset="0.5" stopColor="var(--color-steel-4)" />
          <stop offset="0.52" stopColor="var(--color-ink-meta)" />
          <stop offset="1" stopColor={DARK} />
        </linearGradient>
        <linearGradient id="metal" x2="0" y2="1">
          <stop stopColor="var(--color-steel-3)" />
          <stop offset="0.3" stopColor="var(--color-canvas)" />
          <stop offset="1" stopColor="var(--color-steel-4)" />
        </linearGradient>
        <linearGradient id="rim" x2="1" y2="1">
          <stop stopColor="var(--color-canvas)" />
          <stop offset="1" stopColor="var(--color-steel-3)" />
        </linearGradient>
        <radialGradient id="shadow">
          <stop stopColor="var(--color-ink)" stopOpacity={0.5} />
          <stop offset="1" stopColor="var(--color-ink)" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="beam">
          <stop stopColor="#ffe9b0" stopOpacity={0.85} />
          <stop offset="1" stopColor="#ffe9b0" stopOpacity={0} />
        </linearGradient>
        <clipPath id="box-clip">
          <rect x={20} y={30} width={690} height={192} rx={4} />
        </clipPath>
      </defs>

      <ellipse cx={475} cy={289} rx={470} ry={9} fill="url(#shadow)" />

      <g className="truck-body">
        {/* Chassis, landing gear, side guard, tank */}
        <path d="M30 222H720V236H30ZM600 236H905V250H600Z" fill={DARK} />
        <path d="M545 236H555V274H564V279H536V274H545Z" fill="var(--color-ink-meta)" />
        <path d="M280 246H520V252H280ZM280 260H520V266H280ZM300 236H305V266H300ZM400 236H405V266H400ZM500 236H505V266H500Z" fill="var(--color-steel-4)" />
        <rect x={752} y={242} width={62} height={30} rx={7} fill="url(#metal)" />
        <path d="M768 242V272M798 242V272" stroke="var(--color-ink-meta)" strokeWidth={2} />

        {/* Trailer */}
        <g clipPath="url(#box-clip)">
          <rect x={20} y={30} width={690} height={192} fill="url(#box)" />
          <path d="M610 30H710V222H530Z" fill="var(--color-primary)" />
          <path d="M588 30H610L530 222H508Z" fill="var(--color-sky)" />
          <path d={RIBS.map((x) => `M${x} 38V208`).join("")} stroke="var(--color-navy)" strokeOpacity={0.09} strokeWidth={2} />
          <path d="M20 30H710V38H20ZM20 208H710V222H20Z" fill="var(--color-navy)" />
          <path d="M40 215H700" stroke="var(--color-canvas)" strokeWidth={3} strokeDasharray="22 22" />
        </g>
        <g transform={flip ? "matrix(-1 0 0 1 538 0)" : undefined}>
        <text x={54} y={132} fontSize={84} fontWeight={800} fill="var(--color-navy)" textLength={430} lengthAdjust="spacingAndGlyphs">
          JOY GURU
        </text>
        <text x={57} y={174} fontSize={27} fontWeight={600} fill="var(--color-primary)">
          {line}
        </text>
        </g>
        <path d="M20 200H26V218H20Z" fill="var(--color-danger)" />

        {/* Cab: fairing, shell, glass, door, trim */}
        <path d="M746 60Q752 32 790 28Q840 26 872 50L872 60Z" fill="var(--color-navy)" />
        <path d="M744 240V66Q744 52 760 51L868 48Q888 48 894 64L920 142Q928 152 928 172V240Z" fill="url(#cab)" />
        <path d="M722 100H744V108H722ZM722 200H744V208H722Z" fill={DARK} />
        <path d="M886 66L894 68L919 142L910 146Z" fill={DARK} />
        <path d="M806 76H864Q873 76 876 85L892 142H806Z" fill="url(#glass)" />
        <path d="M798 68H868Q880 68 884 80L902 144V206M798 68V228H826" fill="none" stroke="var(--color-navy)" strokeWidth={2} />
        <path d="M758 76H786V142H758Z" fill="var(--color-navy)" opacity={0.45} />
        <path d="M744 176H928V184H744Z" fill="var(--color-sky)" />
        <rect x={808} y={156} width={22} height={6} rx={3} fill="var(--color-steel-1)" />
        <path d="M890 74H912V80H906V120H896V80H890Z" fill={DARK} />
        <path d="M900 194H928V212H908Q900 212 900 204Z" fill="var(--color-canvas)" />
        <g className="hidden in-[.night]:block">
          <path d="M924 196L1130 168V292L924 212Z" fill="url(#beam)" />
          <path d="M900 194H928V212H908Q900 212 900 204Z" fill="#fff3cf" />
          <path d="M18 198H28V220H18Z" fill="#ff5a4d" />
        </g>
        <path d="M744 228H934V256Q934 264 926 264H744Z" fill={DARK} />
        <path d="M908 238H934V244H908Z" fill="var(--color-steel-4)" />
        <circle cx={866} cy={260} r={39} fill={DARK} />
        <path d="M825 256A41 41 0 0 1 907 256" fill="none" stroke="var(--color-navy)" strokeWidth={6} />
      </g>
      {[84, 154, 224, 640, 708, 866].map((cx) => (
        <Wheel key={cx} cx={cx} />
      ))}
    </svg>
  );
}
