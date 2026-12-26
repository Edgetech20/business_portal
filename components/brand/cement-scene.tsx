import { Pallet } from "./business-yard";
import { NightSky } from "./road-scene";

/** Floors on columns with rods standing out of the top: a building still going up. */
function Frame({ x, wide, floors }: { x: number; wide: number; floors: number }) {
  const top = 140 - floors * 20;
  const columns = [0, 0.33, 0.66, 1].map((at) => x + 3 + at * (wide - 6));
  return (
    <>
      <path d={Array.from({ length: floors }, (_, i) => `M${x - 3} ${top + i * 20}H${x + wide + 3}`).join("")} strokeWidth={4} />
      <path d={columns.map((at) => `M${at} 140V${top}`).join("")} strokeWidth={3.5} />
      <path d={columns.map((at) => `M${at - 2} ${top}V${top - 9}M${at + 2} ${top}V${top - 9}`).join("")} strokeWidth={1} />
    </>
  );
}

function Crane({ x, top }: { x: number; top: number }) {
  const braces = Array.from({ length: Math.floor((140 - top) / 10) }, (_, i) => `M${x - 3} ${140 - i * 10}L${x + 3} ${130 - i * 10}`).join("");
  return (
    <>
      <path d={`M${x - 3} 140V${top}M${x + 3} 140V${top}${braces}M${x - 26} ${top}H${x + 74}M${x} ${top - 14}L${x - 24} ${top}M${x} ${top - 14}L${x + 70} ${top}M${x} ${top - 14}V${top}M${x + 52} ${top}V${top + 26}`} strokeWidth={1.6} />
      <path d={`M${x - 26} ${top}H${x - 14}V${top + 9}H${x - 26}ZM${x + 45} ${top + 26}H${x + 59}V${top + 32}H${x + 45}Z`} fill="currentColor" stroke="none" />
    </>
  );
}

/** Where the cement goes: a town being built. Pale, because the figures sit on top of it. */
function Skyline() {
  return (
    <svg className="absolute inset-x-0 bottom-5 h-35 w-full text-steel-3 opacity-50 in-[.night]:text-steel-4 in-[.night]:opacity-40">
      <defs>
        <pattern id="town" width={760} height={140} patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor">
            <Frame x={30} wide={84} floors={4} />
            <Crane x={142} top={34} />
            <Frame x={334} wide={70} floors={3} />
            <Frame x={520} wide={92} floors={5} />
            <Crane x={642} top={48} />
          </g>
          <g fill="currentColor" fillOpacity={0.6}>
            <path d="M236 140V62H300V140ZM432 140V98L462 78L492 98V140ZM700 140V84H748V140Z" />
          </g>
          <path d="M246 74H290M246 90H290M246 106H290M246 122H290M708 96H740M708 112H740" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={6} strokeDasharray="8 10" className="in-[.night]:hidden" />
        </pattern>
      </defs>
      <rect width="100%" height={140} fill="url(#town)" />
    </svg>
  );
}

const HELMET = "#ffc93c";
const SKIN = "#c98a5e";

/** Someone in a helmet and a blue vest, facing right. `arms` ends where the hands are. Either walks, in colours that show against the bags and the ground, or stands and works with the arms. */
export function Worker({ x, y = 300, arms, walks }: { x: number; y?: number; arms: string; walks?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g stroke={walks ? "#8ea6bd" : "var(--color-navy)"} strokeWidth={6} strokeLinecap="round">
        <path className={walks ? "step" : undefined} d="M3-26L-5-2" />
        <path className={walks ? "step step-other" : undefined} d="M3-26L11-2" />
      </g>
      <path d="M-3-52H8L9-24H-3Z" fill={walks ? HELMET : "var(--color-primary)"} />
      <path d="M-3-40H8.5" stroke="#ffffff" strokeWidth={3} />
      <path className={walks ? undefined : "work-arms"} d={arms} fill="none" stroke={SKIN} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={4} cy={-60} r={6.5} fill={SKIN} />
      <path d="M-5-61A9 8.5 0 0 1 13-61H16V-59H-5Z" fill={HELMET} />
    </g>
  );
}

/** Two people taking bags to the site and coming back empty. They face the way they walk. */
function Carriers() {
  return (
    <>
      <svg className="carry yard-paint">
        <g className="carry-turn">
          <g transform="translate(20 48) scale(0.5)">
            <path d="M34-3H62M36-3L22-50" fill="none" stroke="#5d7690" strokeWidth={3.5} strokeLinecap="round" />
            <g className="carry-load">
              <path d="M37-16H63V-4H40ZM34-29H60V-17H37ZM31-42H57V-30H34Z" fill="var(--bag)" stroke="var(--bag-edge)" />
              <path d="M46-16H53V-4H46ZM43-29H50V-17H43ZM40-42H47V-30H40Z" fill="var(--color-primary)" />
            </g>
            <circle cx={38} cy={-5} r={5} fill="#1c2736" stroke="#c6d5e2" />
            <Worker x={0} y={0} walks arms="M4-48L22-42" />
          </g>
        </g>
      </svg>
      <svg className="carry carry-second yard-paint">
        <g className="carry-turn">
          <g transform="translate(20 48) scale(0.5)">
            <Worker x={0} y={0} walks arms="M4-48L17-50" />
            <g className="carry-load">
              <path d="M-15-82H23V-69H-15Z" fill="var(--bag)" stroke="var(--bag-edge)" />
              <path d="M-1-82H9V-69H-1Z" fill="var(--color-primary)" />
              <path d="M17-50L18-70" stroke={SKIN} strokeWidth={4.5} strokeLinecap="round" />
            </g>
          </g>
        </g>
      </svg>
    </>
  );
}

/** Concrete mixer with its drum turning. Stands on y 300, about 100 wide. `id` keeps the clip of each one apart. */
function Mixer({ x, id }: { x: number; id: string }) {
  const drum = "M-34-15L-14-30H12L34-19V19L12 30H-14L-34 15Z";
  return (
    <g transform={`translate(${x} 300)`}>
      <path d="M22-10L42-58L70-10M42-58V-30M14-10H84" fill="none" stroke="var(--color-navy)" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M70-46H94V-18H70Z" fill="var(--color-primary)" />
      <path d="M75-39H89M75-33H89M75-27H89" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={2} />
      <circle cx={24} cy={-9} r={9} fill="#1c2736" /><circle cx={24} cy={-9} r={3.5} fill="#c6d5e2" />
      <circle cx={78} cy={-9} r={9} fill="#1c2736" /><circle cx={78} cy={-9} r={3.5} fill="#c6d5e2" />
      <g transform="translate(46 -62) rotate(20)">
        <clipPath id={id}><path d={drum} /></clipPath>
        <path d={drum} fill="#f8fbff" stroke="#7f97ad" />
        <g clipPath={`url(#${id})`}>
          <path className="mixer-drum" d={[-60, -30, 0, 30].map((y) => `M-40 ${y}L40 ${y + 18}V${y + 30}L-40 ${y + 12}Z`).join("")} fill="var(--color-primary)" />
          <path d="M-40 14H40V34H-40Z" fill="var(--color-navy)" fillOpacity={0.18} />
        </g>
        <path d="M-37-17H-31V17H-37Z" fill="var(--color-navy)" />
      </g>
    </g>
  );
}

/** Sand waiting to go into the mixer. */
const Heap = ({ x, wide, high }: { x: number; wide: number; high: number }) => (
  <g transform={`translate(${x} 300)`}>
    <path d={`M0 0Q${wide * 0.3}-${high * 0.4} ${wide * 0.5}-${high}Q${wide * 0.7}-${high * 0.4} ${wide} 0Z`} fill="#a9bccd" />
    <path d={`M${wide * 0.5}-${high}Q${wide * 0.7}-${high * 0.4} ${wide} 0H${wide * 0.62}Q${wide * 0.6}-${high * 0.5} ${wide * 0.5}-${high}Z`} fill="#7f97ad" fillOpacity={0.55} />
  </g>
);

/** The building being cast: silo and mixer on the left, crane over the frame on the right. */
function Site() {
  const floors = [122, 180, 238];
  const columns = [352, 420, 488, 556];
  const mast = Array.from({ length: 11 }, (_, i) => `M286 ${296 - i * 20}L302 ${276 - i * 20}M302 ${296 - i * 20}L286 ${276 - i * 20}`).join("");
  return (
    <svg viewBox="0 40 580 260" preserveAspectRatio="xMidYMax" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id="site-silo">
          <stop stopColor="#c6d5e2" />
          <stop offset="0.3" stopColor="#ffffff" />
          <stop offset="1" stopColor="#a9bccd" />
        </linearGradient>
      </defs>
      <g className="yard-paint">
        {/* Silo */}
        <path d="M22 300V210M78 300V210M22 296L78 232M78 296L22 232" fill="none" stroke="var(--color-navy)" strokeWidth={5} />
        <path d="M14 112H86V208L60 244H40L14 208Z" fill="url(#site-silo)" stroke="#7f97ad" />
        <path d="M14 112Q50 84 86 112Z" fill="var(--color-navy)" />
        <path d="M14 142H86V172H14Z" fill="var(--color-primary)" />
        <text x={50} y={162} textAnchor="middle" fontSize={14} fontWeight={700} fill="#ffffff">CEMENT</text>
        <path d="M46 244H54V256H46Z" fill="#344054" />
        {/* Frame of the building */}
        <path d="M346 126H562V300H346Z" fill="#dde8f1" />
        <path d="M424 184H484V238H424ZM492 242H552V300H492Z" fill="#a9bccd" />
        <path d="M438 196H470V226H438ZM506 256H538V286H506Z" fill="#5f9bd8" stroke="#ffffff" strokeWidth={3} />
        <path d={columns.map((at) => `M${at - 5} 122H${at + 5}V300H${at - 5}Z`).join("")} fill="#8ea6bd" />
        <path d={floors.map((y) => `M338 ${y}H570V${y + 10}H338Z`).join("")} fill="#5d7690" />
        <path d={columns.map((at) => `M${at - 3} 122V104M${at + 3} 122V104`).join("")} stroke="#344054" strokeWidth={2} />
        {/* Scaffolding */}
        <path d="M334 300V128M384 300V128M334 172H384M334 230H384M334 286L384 230M384 286L334 230M334 230L384 172M384 230L334 172" fill="none" stroke="var(--color-primary)" strokeWidth={3} />
        {/* Off the roof by dark, where the moon is */}
        <g className="in-[.night]:hidden"><Worker x={512} y={122} arms="M4-48L20-38" /></g>
        {/* Crane */}
        <path d={`M286 300V66M302 300V66${mast}`} fill="none" stroke="var(--color-navy)" strokeWidth={3} />
        <path d="M278 294H310V300H278Z" fill="#344054" />
        <path d="M232 58H500V66H232Z" fill="var(--color-primary)" />
        <path d="M294 40L240 58M294 40L478 58M294 40V58" fill="none" stroke="var(--color-navy)" strokeWidth={2.5} />
        <path d="M232 58H256V80H232Z" fill="#344054" />
        <path d="M300 66H318V84H300Z" fill="#7fb7e6" stroke="var(--color-navy)" strokeWidth={2} />
        <g className="crane-load">
          <path d="M452 46V78L436 88M452 78L468 88" fill="none" stroke="#344054" strokeWidth={2} />
          <path d="M432 88H472V97H432Z" fill="var(--bag)" stroke="var(--bag-edge)" /><path d="M446 88H458V97H446Z" fill="var(--color-primary)" />
        </g>
        {/* Mixing */}
        <Heap x={92} wide={74} high={34} />
        <Mixer x={176} id="site-drum" />
        <Worker x={152} arms="M4-48L22-56L34-60" />
        <Pallet x={384} rows={2} wide={1} />
        <path d="M352 188H556V226H352Z" fill="var(--color-navy)" />
        <text x={454} y={213} textAnchor="middle" fontSize={18.5} fontWeight={700} letterSpacing={0.5} fill="#ffffff">JOY GURU TRADING</text>
      </g>
      <g className="yard-lights">
        <path d="M506 256H538V286H506Z" fill="#ffd27a" />
        <path d="M302 74L200 300H400Z" fill="#ffd27a" fillOpacity={0.1} />
        <path d="M300 66H318V84H300Z" fill="#ffd27a" />
        <circle cx={294} cy={40} r={3.5} fill="#ff6b5e" /><circle cx={498} cy={56} r={3} fill="#ff6b5e" />
        <path d="M352 188H556V226H352Z" fill="var(--color-primary)" />
        <text x={454} y={213} textAnchor="middle" fontSize={18.5} fontWeight={700} letterSpacing={0.5} fill="#ffffff">JOY GURU TRADING</text>
      </g>
    </svg>
  );
}

/** The dashboard banner for Trading: a building site with cement being mixed, in the colours of the Transport banner. Night colours are in globals.css. */
export function CementScene() {
  return (
    <div className="scene-idle absolute inset-0 bg-linear-to-b from-steel-1 to-band-blue [--bag-edge:#a9bccd] [--bag:#ffffff] [--wood:#5d7690]" aria-hidden="true">
      <NightSky />
      <Skyline />
      <div className="absolute inset-x-0 bottom-0 h-5 border-t-2 border-ink-meta bg-linear-to-b from-ink-list to-ink-body" />
      {/* Stops short of the site. The rounding ends it between two things, never through one */}
      <svg className="yard-paint absolute bottom-2 left-0 h-12 w-[round(down,100%-12rem,165px)] sm:w-[round(down,100%-14.5rem,165px)] md:w-[round(down,100%-12.5rem,165px)] min-[84rem]:w-[round(down,100%-22rem,165px)] min-[90rem]:w-[round(down,100%-25.5rem,165px)]">
        <defs>
          {/* Everything stands on y 300, brought down here to the foot of the drawing */}
          <pattern id="bags" width={330} height={60} patternUnits="userSpaceOnUse">
            <g transform="translate(0 -102) scale(0.5)">
              <Pallet x={40} rows={2} wide={3} />
              <Pallet x={236} rows={3} wide={1} />
              <Heap x={436} wide={62} high={28} />
              <Worker x={486} arms="M4-48L20-54L30-58" />
              <Mixer x={510} id="yard-drum" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height={48} fill="url(#bags)" />
      </svg>
      <div className="absolute bottom-1 left-0 h-12 w-[calc(100%-12rem)] sm:w-[calc(100%-14.5rem)] md:w-[calc(100%-12.5rem)] min-[84rem]:w-[calc(100%-22rem)] min-[90rem]:w-[calc(100%-25.5rem)]">
        <Carriers />
      </div>
      <div className="absolute right-4 bottom-2 h-18 w-40 sm:h-22 sm:w-49 md:h-19 md:w-42 min-[84rem]:right-6 min-[84rem]:h-34 min-[84rem]:w-76 min-[90rem]:h-40 min-[90rem]:w-89">
        <Site />
      </div>
    </div>
  );
}
