import { Truck } from "./truck";

const TILE = 1200; // matches the scroll distance in globals.css
const HEIGHT = 320;

/** Strip that repeats every TILE px, so it can scroll forever without a seam. 300% wide so it still reaches the edge scaled to 0.35. */
export function Strip({ id, className, children }: { id: string; className: string; children: React.ReactNode }) {
  return (
    <svg className={`absolute left-0 h-80 w-[calc(300%+1200px)] ${className}`}>
      <defs>
        <linearGradient id={`${id}-cyl`}>
          <stop stopColor="var(--silo-side, var(--color-steel-2))" />
          <stop offset="0.3" stopColor="var(--silo-light, var(--color-steel-1))" />
          <stop offset="1" stopColor="var(--silo-dark, var(--color-steel-3))" />
        </linearGradient>
        <pattern id={id} width={TILE} height={HEIGHT} patternUnits="userSpaceOnUse">
          {children}
        </pattern>
      </defs>
      <rect width="100%" height={HEIGHT} fill={`url(#${id})`} />
    </svg>
  );
}

function Pylon({ x }: { x: number }) {
  return (
    <path
      transform={`translate(${x} 0)`}
      d="M-22 320L-6 120L0 90L6 120L22 320M-34 132H34M-28 158H28M-34 132L-6 120M34 132L6 120M-8 158L12 200L-15 235L18 275L-22 320M8 158L-12 200L15 235L-18 275L22 320"
    />
  );
}

/** Power lines and distant sheds, hazed by distance. */
export function Distance() {
  return (
    <>
      <g className="hidden vivid-day:block">
        <path d="M0 250C130 250 240 176 400 216S640 270 780 206S1070 250 1200 250V320H0Z" fill="#a9d8a4" />
        <path d="M0 280C130 280 300 236 460 270S820 292 940 256S1090 280 1200 280V320H0Z" fill="#7cc07c" />
      </g>
      <path className="vivid-day:hidden" d="M0 320V286H90V272H210V290H330V262L370 250L410 262V290H560V278H700V292H860V268H980V284H1100V276H1200V320Z" fill="var(--color-steel-1)" />
      <g fill="none" stroke="var(--pylon, var(--color-steel-2))" strokeWidth={2}>
        <Pylon x={300} />
        <Pylon x={900} />
        <path
          d="M266 132Q0 196-334 132M334 132Q600 196 866 132M934 132Q1200 196 1466 132M328 158Q600 222 872 158M928 158Q1200 222 1472 158M272 158Q0 222-328 158M266 132Q0 196-266 132"
          strokeWidth={1}
        />
      </g>
    </>
  );
}

/** Cement works: silos, conveyor gallery, preheater tower, kiln, stack, dispatch shed. */
export function CementWorks() {
  const cyl = "url(#works-cyl)";
  const line = "var(--frame, var(--color-steel-4))";
  return (
    <>
      {[90, 158, 226, 294].map((x) => (
        <g key={x}>
          <path d={`M${x} 320V134L${x + 20} 118H${x + 44}L${x + 64} 134V320Z`} fill={cyl} />
          <path d={`M${x} 134H${x + 64}M${x} 180H${x + 64}M${x} 226H${x + 64}M${x} 272H${x + 64}`} stroke={line} strokeOpacity={0.5} />
        </g>
      ))}
      {/* Head house and walkway over the silos */}
      <path d="M84 96H364V118H84Z" fill="var(--gallery, var(--color-steel-3))" />
      <path d="M96 103H352" stroke="var(--color-canvas)" strokeWidth={6} strokeDasharray="14 8" />
      <path d="M84 84H364M84 90H364M84 84V96M154 84V96M224 84V96M294 84V96M364 84V96" stroke={line} />
      {/* Inclined conveyor gallery */}
      <path d="M430 320L436 158L442 320M500 320L506 198L512 320" fill="none" stroke={line} strokeWidth={3} />
      <path d="M360 98L564 214V234L360 118Z" fill="var(--gallery, var(--color-steel-3))" />
      <path d="M368 109L558 217" stroke="var(--color-canvas)" strokeWidth={4} strokeDasharray="12 10" />
      {/* Preheater tower */}
      <path d="M560 60H664V320H560Z" fill="var(--tower, var(--color-steel-1))" />
      {[70, 130, 190].map((y) => (
        <g key={y} fill={cyl}>
          <path d={`M570 ${y}H604V${y + 22}L590 ${y + 48}H584L570 ${y + 22}Z`} />
          <path d={`M620 ${y + 8}H654V${y + 30}L640 ${y + 54}H634L620 ${y + 30}Z`} />
        </g>
      ))}
      <path d="M560 320V60H664V320M612 60V320M552 60H672M552 124H672M552 188H672M552 252H672" fill="none" stroke={line} strokeWidth={3} />
      <path d="M560 252L612 188L664 252M560 320L612 252L664 320" fill="none" stroke={line} strokeWidth={1.5} />
      <path d="M576 60V40H640V60M640 46H710V70" fill="none" stroke="var(--pipe, var(--color-steel-3))" strokeWidth={9} />
      {/* Stack */}
      <path d="M700 320L704 20H726L730 320Z" fill={cyl} />
      <path d="M704 20H726L726.3 40H703.7ZM703.4 60H726.6L726.9 80H703.1Z" fill="var(--stack-band, var(--color-steel-4))" />
      {/* Rotary kiln on piers */}
      <path d="M752 320V270H776V320ZM828 320V276H852V320ZM904 320V282H928V320Z" fill="var(--color-steel-3)" />
      <path d="M664 232L950 254V286L664 264Z" fill="var(--kiln, var(--color-steel-2))" />
      <path d="M664 232L950 254V262L664 240Z" fill="var(--kiln-light, var(--color-steel-1))" />
      <path d="M764 239V273M840 245V279M916 251V285" stroke={line} strokeWidth={8} />
      {/* Dispatch shed */}
      <path d="M950 320V226L1055 196L1160 226V320Z" fill="var(--shed, var(--color-steel-2))" />
      <path d="M942 230L1055 197L1168 230" fill="none" stroke="var(--roof, var(--color-steel-4))" strokeWidth={5} />
      <path d="M970 320V262H1020V320ZM1032 320V262H1082V320ZM1094 320V262H1144V320Z" fill="var(--door, var(--color-steel-4))" />
      <path d="M970 274H1144M970 286H1144M970 298H1144" stroke="var(--shed, var(--color-steel-2))" />
    </>
  );
}

function Tree({ x, size, fill }: { x: number; size: number; fill: string }) {
  return (
    <g transform={`translate(${x} 320) scale(${size})`}>
      <path d="M-3 0V-42H3V0Z" fill="#8a5a3c" />
      <path d="M0-96C16-96 24-84 22-74C34-70 34-50 22-44C16-34-16-34-22-44C-34-50-34-70-22-74C-24-84-16-96 0-96Z" fill={fill} />
      <path d="M-4-90C-14-86-18-80-15-72C-24-68-25-56-19-50C-14-62-10-76-4-90Z" fill="#ffffff" fillOpacity={0.22} />
    </g>
  );
}

/** Highway crash barrier with reflectors. */
export function Barrier() {
  return (
    <>
      <g className="hidden vivid-day:block">
        {[[60, 1, "#3f9d58"], [118, 0.75, "#5bb567"], [430, 0.9, "#4aa960"], [700, 1.05, "#3f9d58"], [752, 0.7, "#6cc06f"], [1010, 0.85, "#4aa960"]].map(([x, size, fill]) => <Tree key={x} x={x as number} size={size as number} fill={fill as string} />)}
        <path d="M0 320V300Q30 290 60 300T120 300T180 300T240 300T300 300T360 300T420 300T480 300T540 300T600 300T660 300T720 300T780 300T840 300T900 300T960 300T1020 300T1080 300T1140 300T1200 300V320Z" fill="#4fae62" />
      </g>
      <path d="M0 308H1200V320H0Z" fill="var(--color-steel-3)" />
      <path d={Array.from({ length: 12 }, (_, i) => `M${i * 100 + 46} 282H${i * 100 + 54}V320H${i * 100 + 46}Z`).join("")} fill="var(--color-ink-meta)" />
      <path d="M0 284H1200V302H0Z" fill="var(--color-steel-2)" />
      <path d="M0 286H1200M0 297H1200" stroke="var(--color-canvas)" strokeWidth={2} />
      <path d="M0 293H1200M0 302H1200" stroke="var(--color-steel-4)" strokeWidth={2} />
    </>
  );
}

/** Moon and a few stars in the top right corner. Shows after dark on wide screens, and sooner where the scene fills the page. */
export function NightSky() {
  return (
    <svg viewBox="0 0 320 120" className="absolute top-0 right-0 hidden w-80 min-[84rem]:in-[.night]:block lg:in-[.vivid]:in-[.night]:block">
      <path d="M262 26A20 20 0 1 0 282 56A17 17 0 0 1 262 26Z" fill="#f4ecd2" />
      <path d="M66 78h0M98 22h0M134 58h0M172 30h0M204 84h0M222 18h0M300 92h0M304 20h0" stroke="#dbe7f5" strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  );
}

export const Clouds = () => (
  <Strip id="clouds" className="scene-distance top-0">
    {[[150, 92, 1], [560, 190, 0.8], [800, 70, 1.2], [1040, 215, 0.7]].map(([x, y, size]) => (
      <path key={x} transform={`translate(${x} ${y}) scale(${size})`} d="M-62 20C-80 20-82-4-62-6C-60-26-32-32-22-18C-12-40 26-36 28-12C46-18 62-4 56 8C66 10 64 20 54 20Z" fill="#ffffff" fillOpacity={0.9} />
    ))}
  </Strip>
);

/** Sun and drifting clouds of the coloured scene. */
export function DaySky() {
  return (
    <div className="hidden vivid-day:block">
      <svg viewBox="0 0 200 200" className="absolute -top-4 -right-4 w-32 lg:-top-6 lg:-right-6 lg:w-56">
        <circle cx={100} cy={100} r={88} fill="#fff2b8" fillOpacity={0.35} />
        <circle cx={100} cy={100} r={64} fill="#ffe58a" fillOpacity={0.55} />
        <circle cx={100} cy={100} r={42} fill="#ffc93c" />
      </svg>
      <Clouds />
    </div>
  );
}

/** Decorative: the lorry passing a cement works. Motion lives in globals.css under .scene. */
export function RoadScene({ truck = "lg:w-[min(46rem,calc(100vw-37rem))]", vivid }: { truck?: string; /** Full colours instead of steel blue. */ vivid?: boolean }) {
  return (
    <div
      className={`scene pointer-events-none absolute inset-0 bg-linear-to-b from-steel-1 via-band-blue via-45% to-canvas to-85% ${vivid ? "vivid" : ""}`}
      aria-hidden="true"
    >
      <NightSky />
      <DaySky />
      <Strip id="distance" className="scene-distance bottom-16 lg:bottom-24">
        <Distance />
      </Strip>
      <Strip id="works" className="scene-works bottom-16 lg:bottom-24">
        <CementWorks />
      </Strip>
      <Strip id="barrier" className="scene-barrier bottom-16 lg:bottom-24">
        <Barrier />
      </Strip>
      <div className="absolute inset-x-0 bottom-0 h-16 overflow-hidden border-t-4 border-ink-meta bg-linear-to-b from-ink-list to-ink-body lg:h-24">
        <div className="mt-1.5 h-0.5 bg-steel-2" />
        <div className="scene-road absolute bottom-4 left-0 h-1 w-[calc(100%+192px)] bg-[repeating-linear-gradient(90deg,var(--color-canvas)_0_80px,transparent_80px_192px)] lg:bottom-7 lg:h-1.5" />
      </div>
      <div className="absolute inset-x-0 bottom-10 mx-auto max-w-[80rem] px-6 lg:bottom-16 lg:px-12">
        <Truck className={`scene-truck block w-full max-w-96 lg:max-w-none ${truck}`} />
      </div>
    </div>
  );
}
