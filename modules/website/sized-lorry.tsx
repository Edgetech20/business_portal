import type { SIZES } from "./enquiry";

const LONG: Record<number, number> = { 6: 190, 10: 250, 12: 300, 14: 335, 16: 370, 18: 430 };
/** Where the wheels are, from the front. The front ones have two tyres, the others four. */
const wheelsOf = (tyres: number) => {
  const back = 480 - LONG[tyres];
  const rear = Array.from({ length: Math.floor(tyres / 4) - (tyres % 4 ? 0 : 1) }, (_, i) => back + 38 + i * 48);
  const front = tyres % 4 ? [548] : [548, 497];
  if (tyres === 18) rear.splice(2, 2, 408, 456);
  return [...front, ...rear];
};

/** An open lorry that grows with the weight, loaded as full as it would be. */
export function SizedLorry({ size, tonnes }: { size: (typeof SIZES)[number]; tonnes: number }) {
  const long = LONG[size.tyres];
  const back = 480 - long;
  const wheels = wheelsOf(size.tyres);
  const heap = 14 + 44 * (tonnes / size.tonnes);
  return (
    <svg viewBox="20 0 590 196" className="sized-lorry block w-full" aria-hidden="true">
      <path d="M20 190H610" stroke="var(--color-steel-3)" strokeWidth={3} />
      {/* Sacks */}
      <rect style={{ x: back + 12, y: 78 - heap, width: long - 24, height: heap + 20 }} rx={12} fill="#e6cf9f" />
      <rect style={{ x: back + 34, y: 70 - heap, width: long - 68, height: 24 }} rx={12} fill="#f3e3c3" />
      <rect style={{ x: back, y: 68, width: long }} height={78} rx={4} fill="var(--color-primary)" />
      <rect style={{ x: back, y: 68, width: long }} height={10} fill="#ffc93c" />
      <rect style={{ x: back, y: 134, width: long }} height={12} fill="var(--color-navy)" />
      <rect style={{ x: back + 14, y: 88, width: long - 28 }} height={36} rx={3} fill="none" stroke="#ffffff" strokeWidth={3} strokeDasharray="28 8" />
      <rect style={{ x: back + 6, y: 146, width: 584 - back - 6 }} height={10} fill="#344054" />
      {/* Cab */}
      <path d="M488 146V46Q488 36 498 36H556Q566 36 570 46L586 96Q590 102 590 110V146Z" fill="#f2a33a" />
      <path d="M524 50H554Q560 50 562 56L574 94H524Z" fill="#27435f" />
      <path d="M498 50H514V94H498Z" fill="#27435f" />
      <path d="M488 108H590V118H488Z" fill="#d9573f" />
      <path d="M578 122H590V134H578Z" fill="#fff3cf" />
      <path d="M572 140H596V154H572Z" fill="#344054" />
      {/* Six at most. The ones not needed wait at the back, out of sight */}
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} style={{ transform: `translate(${wheels[i] ?? back + 38}px, 166px)`, opacity: i < wheels.length ? 1 : 0 }}>
          <circle r={23} fill="#1c2736" /><circle r={12} fill="#dde8f1" /><circle r={4} fill="#7f97ad" />
        </g>
      ))}
    </svg>
  );
}
