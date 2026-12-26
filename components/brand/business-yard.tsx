import type { ModuleSlug } from "@/modules/types";

/** One bag of cement, lying flat, 60 by 22. */
function Bag({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M3 2Q30-2 57 2Q61 11 57 20Q30 24 3 20Q-1 11 3 2Z" fill="var(--bag, #f6ecd6)" stroke="var(--bag-edge, #cdb990)" />
      <path d="M17 0.500Q30-1 43 0.500V21.500Q30 23 17 21.500Z" fill="var(--color-primary)" />
      <text x={30} y={13.500} textAnchor="middle" fontSize={5.500} fontWeight={700} fill="#ffffff">CEMENT</text>
    </g>
  );
}

/** Bags in rows on a pallet, standing on the ground at x. */
export function Pallet({ x, rows, wide = 2 }: { x: number; rows: number; wide?: number }) {
  return (
    <g transform={`translate(${x} 300)`}>
      <path d={`M0-10H${wide * 60 + 4}V-5H0ZM6-5H16V0H6ZM${wide * 60 - 12}-5H${wide * 60 - 2}V0H${wide * 60 - 12}Z`} fill="var(--wood, #9a6a3f)" />
      {Array.from({ length: rows * wide }, (_, i) => <Bag key={i} x={2 + (i % wide) * 60} y={-32 - Math.floor(i / wide) * 21} />)}
    </g>
  );
}

function Tree({ x, size = 1 }: { x: number; size?: number }) {
  return (
    <g transform={`translate(${x} 300) scale(${size})`}>
      <path d="M-3 0V-42H3V0Z" fill="#8a5a3c" />
      <path d="M0-96C16-96 24-84 22-74C34-70 34-50 22-44C16-34-16-34-22-44C-34-50-34-70-22-74C-24-84-16-96 0-96Z" fill="#3f9d58" />
      <path d="M-4-90C-14-86-18-80-15-72C-24-68-25-56-19-50C-14-62-10-76-4-90Z" fill="#ffffff" fillOpacity={0.22} />
    </g>
  );
}

function Shutter({ x, className }: { x: number; className?: string }) {
  return (
    <g className={className}>
      <path d={`M${x} 178H${x + 96}V300H${x}Z`} fill="#c9d6e3" />
      <path d={Array.from({ length: 10 }, (_, i) => `M${x} ${190 + i * 12}H${x + 96}`).join("")} stroke="#9fb2c5" strokeWidth={2} />
    </g>
  );
}

/** The back of a lorry standing in a loading bay. */
function Docked({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M14 286H28V300H14ZM62 286H76V300H62Z" fill="#1c2736" />
      <path d="M8 196H82V284H8Z" fill="#fbfdff" />
      <path d="M8 196H82V206H8Z" fill="var(--color-navy)" />
      <path d="M45 206V276M36 214V268M54 214V268" stroke="#a9bccd" strokeWidth={2} />
      <path d="M8 276H82V286H8Z" fill="#344054" />
      <path d="M12 278H22V284H12ZM68 278H78V284H68Z" fill="#e2574c" />
    </g>
  );
}

function Depot() {
  return (
    <>
      <g className="yard-paint">
        <Tree x={24} size={1.1} />
        <Tree x={540} size={1.2} />
        <Tree x={508} size={0.8} />
        <path d="M52 128H488V300H52Z" fill="#eef4fa" />
        <path d="M52 128H488V140H52Z" fill="#cfdeec" />
        <path d="M44 74H496V128H44Z" fill="var(--color-primary)" />
        <path d="M44 122H496V128H44Z" fill="var(--color-navy)" />
        <text x={270} y={109} textAnchor="middle" fontSize={27} fontWeight={700} letterSpacing={1} fill="#ffffff">JOY GURU TRANSPORT</text>
        {/* Bays */}
        <path d="M66 172H174V300H66ZM182 172H290V300H182ZM298 172H406V300H298Z" fill="#8ea6bd" />
        <path d="M72 178H168V300H72ZM188 178H284V300H188ZM304 178H400V300H304Z" fill="#24374f" />
        <g fontSize={13} fontWeight={700} textAnchor="middle" fill="var(--color-navy)">
          <text x={120} y={163}>1</text>
          <text x={236} y={163}>2</text>
          <text x={352} y={163}>3</text>
        </g>
        <Docked x={75} />
        {/* Goods waiting in the open bay */}
        <path d="M196 262H232V300H196ZM238 270H276V300H238ZM204 230H234V262H204Z" fill="#d99b5b" />
        <path d="M210 262H218V276H210ZM253 270H261V282H253ZM215 230H223V242H215Z" fill="#f3d3a4" />
        {/* Behind the shutter that rises when the business is pointed at */}
        <Docked x={307} />
        <Shutter x={304} className="origin-[0_178px] transition-transform duration-700 ease-out group-hover:scale-y-[0.14] group-focus-visible:scale-y-[0.14] motion-reduce:transition-none" />
        {/* Office */}
        <path d="M418 160H478V206H418Z" fill="#7fb7e6" stroke="#ffffff" strokeWidth={4} />
        <path d="M448 160V206" stroke="#ffffff" strokeWidth={3} />
        <path d="M428 226H468V300H428Z" fill="var(--color-navy)" />
        <circle cx={461} cy={266} r={2.5} fill="#ffc93c" />
        {/* Kilometre stone, as on national highways */}
        <path d="M10 300V268A15 15 0 0 1 40 268V300Z" fill="#ffffff" stroke="#c6d5e2" />
        <path d="M10 270V268A15 15 0 0 1 40 268V270Z" fill="#ffc93c" />
        <text x={25} y={287} textAnchor="middle" fontSize={9} fontWeight={700} fill="#1c2736">NH 19</text>
      </g>
      <g className="yard-lights">
        <path d="M420 162H446V204H420ZM450 162H476V204H450Z" fill="#ffd27a" />
        <path d="M188 178H284V300H188Z" fill="#ffd27a" fillOpacity={0.3} />
        <path d="M44 74H496V122H44Z" fill="var(--color-primary)" />
        <text x={270} y={109} textAnchor="middle" fontSize={27} fontWeight={700} letterSpacing={1} fill="#ffffff">JOY GURU TRANSPORT</text>
      </g>
    </>
  );
}

function Godown() {
  return (
    <>
      <defs>
        <linearGradient id="yard-silo">
          <stop stopColor="#f3e3c3" />
          <stop offset="0.3" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#dcc296" />
        </linearGradient>
      </defs>
      <g className="yard-paint">
        <Tree x={22} size={1.15} />
        {/* Silos and the conveyor into the godown */}
        <path d="M448 300V94L466 76H484L502 94V300ZM506 300V94L524 76H542L560 94V300Z" fill="url(#yard-silo)" />
        <path d="M448 94H502M448 150H502M448 206H502M448 262H502M506 94H560M506 150H560M506 206H560M506 262H560" stroke="#b99f6f" strokeOpacity={0.6} strokeWidth={1.500} />
        <path d="M440 60H564V76H440Z" fill="#f2a33a" />
        <path d="M448 68H556" stroke="#ffffff" strokeWidth={4} strokeDasharray="10 7" />
        <path d="M444 60L372 104V118L444 74Z" fill="#f2a33a" />
        {/* Godown */}
        <path d="M56 138L246 62L436 138V300H56Z" fill="#fdeccb" />
        <path d="M42 146L246 62L450 146" fill="none" stroke="#d9573f" strokeWidth={14} strokeLinejoin="round" />
        <path d="M82 134H410V174H82Z" fill="#c8502f" />
        <text x={246} y={162} textAnchor="middle" fontSize={24} fontWeight={700} letterSpacing={1} fill="#ffffff">JOY GURU TRADING</text>
        <path d="M108 186H384V300H108Z" fill="#c9a26b" />
        <path d="M116 194H376V300H116Z" fill="#4b3326" />
        {/* Stock inside */}
        <path d="M116 194H376V206H116Z" fill="#2f1f17" />
        <Pallet x={124} rows={4} wide={2} />
        <Pallet x={254} rows={3} wide={1} />
        {/* Outside */}
        <Pallet x={40} rows={2} wide={1} />
        <g className="transition-transform duration-700 ease-out group-hover:-translate-x-7 group-focus-visible:-translate-x-7 motion-reduce:transition-none">
          <path d="M392 288H336V292H392Z" fill="#1c2736" />
          <path d="M332 280H396V285H332ZM336 285H344V288H336ZM384 285H392V288H384Z" fill="#9a6a3f" />
          <Bag x={334} y={258} />
          <Bag x={334} y={237} />
          <path d="M394 206H400V294H394Z" fill="#344054" />
          <path d="M404 262H450Q458 262 458 270V290H404Z" fill="#ffb32e" />
          <path d="M410 262V222H440L450 262" fill="none" stroke="#344054" strokeWidth={4} />
          <path d="M422 262V246H436V262Z" fill="#344054" />
          <circle cx={429} cy={238} r={7} fill="#c98a5e" />
          <path d="M421 237A8 8 0 0 1 437 237Z" fill="var(--color-primary)" />
          <g fill="#1c2736"><circle cx={416} cy={290} r={10} /><circle cx={447} cy={291} r={9} /></g>
          <g fill="#c6d5e2"><circle cx={416} cy={290} r={4} /><circle cx={447} cy={291} r={3.500} /></g>
        </g>
      </g>
      <g className="yard-lights">
        <path d="M116 194H376V300H116Z" fill="#ffd27a" fillOpacity={0.2} />
        <path d="M82 134H410V174H82Z" fill="#c8502f" />
        <text x={246} y={162} textAnchor="middle" fontSize={24} fontWeight={700} letterSpacing={1} fill="#ffffff">JOY GURU TRADING</text>
        <path d="M448 68H556" stroke="#ffd27a" strokeWidth={4} strokeDasharray="10 7" />
      </g>
    </>
  );
}

/** The place where a business works, standing on the ground. Decorative. Night colours are in globals.css. */
export const BusinessYard = ({ slug }: { slug: ModuleSlug }) => (
  <svg viewBox="0 40 580 260" preserveAspectRatio="xMidYMax" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
    {slug === "transport" ? <Depot /> : <Godown />}
  </svg>
);
