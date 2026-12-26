import { Worker } from "@/components/brand/cement-scene";

const Tree = ({ x, size = 1, fill = "#3f9d58" }: { x: number; size?: number; fill?: string }) => (
  <g transform={`translate(${x} 300) scale(${size})`}>
    <path d="M-3 0V-42H3V0Z" fill="#8a5a3c" />
    <path d="M0-96C16-96 24-84 22-74C34-70 34-50 22-44C16-34-16-34-22-44C-34-50-34-70-22-74C-24-84-16-96 0-96Z" fill={fill} />
    <path d="M-4-90C-14-86-18-80-15-72C-24-68-25-56-19-50C-14-62-10-76-4-90Z" fill="#ffffff" fillOpacity={0.22} />
  </g>
);

const Sign = ({ x, y, size, children }: { x: number; y: number; size: number; children: string }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight={700} letterSpacing={1} fill="#ffffff">{children}</text>
);

/** Where the goods are loaded. */
function Factory() {
  return (
    <>
      <g className="yard-paint">
        <Tree x={556} size={1.1} />
        <path d="M418 300L424 52H446L452 300ZM468 300L473 80H491L496 300Z" fill="#e8a07a" />
        <path d="M423.5 70H446.500L447 86H423ZM472.5 98H491.500L492 112H472Z" fill="#ffffff" />
        <path d="M300 300V150H530V300Z" fill="#fdeccb" />
        <path d="M292 138H538V152H292Z" fill="#d9774a" />
        <path d="M320 172H360V204H320ZM376 172H416V204H376ZM432 172H472V204H432ZM488 172H518V204H488Z" fill="#7fb7e6" stroke="#ffffff" strokeWidth={4} />
        <path d="M430 300V232H486V300Z" fill="#8a5a3c" />
        {/* Sawtooth hall */}
        <path d="M36 300V148L112 96V148L188 96V148L264 96V148L340 96V300Z" fill="#7cb8e8" />
        <path d="M44 146L104 105V146ZM120 146L180 105V146ZM196 146L256 105V146ZM272 146L332 105V146Z" fill="#dff1ff" />
        <path d="M36 158H340V196H36Z" fill="#3d78b0" />
        <Sign x={188} y={186} size={25}>YOUR FACTORY</Sign>
        <path d="M52 212H176V300H52ZM200 212H324V300H200Z" fill="#dff1ff" />
        <path d="M60 220H168V300H60Z" fill="#27435f" />
        <path d="M208 220H316V300H208Z" fill="#c9d6e3" />
        <path d={Array.from({ length: 6 }, (_, i) => `M208 ${232 + i * 12}H316`).join("")} stroke="#9fb2c5" strokeWidth={2} />
        <path d="M112 264H150V300H112ZM118 232H146V264H118Z" fill="#d99b5b" />
        <path d="M128 264H135V278H128ZM129 232H135V244H129Z" fill="#f3d3a4" />
        <Worker x={352} arms="M4-48L20-54L28-62" />
      </g>
      <g className="yard-lights">
        <path d="M60 220H168V300H60Z" fill="#ffd27a" fillOpacity={0.35} />
        <path d="M322 174H358V202H322ZM434 174H470V202H434Z" fill="#ffd27a" />
        <path d="M36 158H340V196H36Z" fill="#3d78b0" />
        <Sign x={188} y={186} size={25}>YOUR FACTORY</Sign>
      </g>
    </>
  );
}

/** A gantry over the highway, and a dhaba beside it. */
function Highway() {
  const board = (
    <>
      <path d="M44 66H282V132H44Z" fill="#1f7a4d" stroke="#ffffff" strokeWidth={4} />
      <path d="M163 74V124" stroke="#ffffff" strokeWidth={2} />
      <Sign x={103} y={96} size={17}>KOLKATA</Sign>
      <Sign x={224} y={96} size={17}>DELHI</Sign>
      <path d="M112 114H94M101 107L94 114L101 121M224 122V106M218 112L224 105L230 112" fill="none" stroke="#ffffff" strokeWidth={3} />
    </>
  );
  return (
    <>
      <g className="yard-paint">
        <Tree x={566} size={1.3} />
        <Tree x={336} size={0.9} fill="#5bb567" />
        <path d="M22 300V54H30V300ZM296 300V54H304V300Z" fill="#7f97ad" />
        <path d="M22 54H304M22 78H304M22 54L46 78L70 54L94 78L118 54L142 78L166 54L190 78L214 54L238 78L262 54L286 78L304 54" fill="none" stroke="#7f97ad" strokeWidth={3} />
        {board}
        {/* Dhaba */}
        <path d="M372 196H536V300H372Z" fill="#fdeccb" />
        <path d="M356 200L384 158H524L552 200Z" fill="#d9573f" />
        <path d="M384 158L376 200M412 158L408 200M440 158V200M468 158V200M496 158L500 200M524 158L532 200" stroke="#b8432e" strokeWidth={2} />
        <path d="M392 128H516V156H392Z" fill="#f2a33a" />
        <Sign x={454} y={149} size={20}>DHABA</Sign>
        <path d="M386 214H470V266H386Z" fill="#6b3f26" />
        <path d="M380 262H476V274H380Z" fill="#8a5a3c" />
        <path d="M396 262V250H412V262ZM420 262V246H440V262Z" fill="#c6d5e2" />
        <path d="M486 216H522V300H486Z" fill="#3f9d58" />
        <path className="dhaba-steam" d="M404 246q-4-5 0-10t0-10M430 242q-4-5 0-10t0-10" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" />
        {/* Charpai */}
        <path d="M316 278H366M320 270V300M362 270V300" stroke="#8a5a3c" strokeWidth={5} strokeLinecap="round" />
        <path d="M320 274H362" stroke="#f3e3c3" strokeWidth={4} />
      </g>
      <g className="yard-lights">
        {board}
        <path d="M386 214H470V262H386Z" fill="#ffd27a" fillOpacity={0.75} />
        <path d="M392 128H516V156H392Z" fill="#f2a33a" />
        <Sign x={454} y={149} size={20}>DHABA</Sign>
        <path d="M360 204Q380 216 400 204T440 204T480 204T520 204T548 204" fill="none" stroke="#ffd27a" strokeWidth={5} strokeDasharray="0 13" strokeLinecap="round" />
      </g>
    </>
  );
}

/** Where the goods are unloaded. */
function Warehouse() {
  return (
    <>
      <g className="yard-paint">
        <Tree x={18} />
        <Tree x={560} size={1.2} fill="#5bb567" />
        <path d="M396 110H526V300H396Z" fill="#f3c9b0" />
        <path d="M388 98H534V112H388Z" fill="#d9774a" />
        <path d="M414 130H446V164H414ZM474 130H506V164H474ZM414 186H446V220H414ZM474 186H506V220H474Z" fill="#7fb7e6" stroke="#ffffff" strokeWidth={4} />
        <path d="M440 300V242H482V300Z" fill="#3d78b0" />
        <path d="M44 146L222 84L400 146V300H44Z" fill="#dff0e2" />
        <path d="M32 152L222 86L412 152" fill="none" stroke="#2f8f63" strokeWidth={14} strokeLinejoin="round" />
        <path d="M76 158H368V196H76Z" fill="#1f7a4d" />
        <Sign x={222} y={186} size={24}>YOUR CUSTOMER</Sign>
        <path d="M64 210H204V300H64ZM228 210H380V300H228Z" fill="#b9d8c1" />
        <path d="M72 218H196V300H72ZM236 218H372V300H236Z" fill="#234a3a" />
        <path d="M290 262H328V300H290ZM330 268H364V300H330ZM304 230H338V262H304Z" fill="#d99b5b" />
        <path d="M305 262H313V276H305ZM343 268H351V280H343ZM317 230H325V242H317Z" fill="#f3d3a4" />
        <Worker x={258} arms="M4-48L18-60L16-74" />
      </g>
      <g className="yard-lights">
        <path d="M72 218H196V300H72ZM236 218H372V300H236Z" fill="#ffd27a" fillOpacity={0.35} />
        <path d="M416 132H444V162H416ZM476 188H504V218H476Z" fill="#ffd27a" />
        <path d="M76 158H368V196H76Z" fill="#1f7a4d" />
        <Sign x={222} y={186} size={24}>YOUR CUSTOMER</Sign>
      </g>
    </>
  );
}

const PLACES = { factory: Factory, highway: Highway, warehouse: Warehouse };

/** A place beside the road, standing on the bottom of its box. */
export function Place({ name }: { name: keyof typeof PLACES }) {
  const Drawing = PLACES[name];
  return (
    <svg viewBox="0 40 580 260" preserveAspectRatio="xMidYMax" className="absolute inset-0 size-full overflow-visible">
      <Drawing />
    </svg>
  );
}

/** Three boxes that go behind the trailer when they are loaded. */
export function Goods({ aboard }: { aboard: boolean }) {
  return (
    <svg viewBox="0 0 84 64" className="drive-goods size-full overflow-visible" data-aboard={aboard}>
      {[["M0 30H38V64H0ZM", "M15 30H23V42H15Z"], ["M42 34H82V64H42ZM", "M58 34H66V44H58Z"], ["M20 0H54V30H20ZM", "M33 0H41V11H33Z"]].map(([box, tape], i) => (
        <g key={box} style={{ transitionDelay: `${(aboard ? 2 - i : i) * 140}ms` }}>
          <path d={box.slice(0, -1)} fill="#d99b5b" stroke="#b97c3e" />
          <path d={tape} fill="#f3d3a4" />
        </g>
      ))}
    </svg>
  );
}
