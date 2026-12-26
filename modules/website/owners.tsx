"use client";

import { useState, type FormEvent } from "react";
import { Field, inputClass } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { code, type Errors } from "@/modules/transport/contact";
import { formatVehicle, TYRE_OPTIONS } from "@/modules/transport/transporters/transporter";
import { readLorry, whatsapp } from "./enquiry";
import { sendClass } from "./planner";
import { TownField } from "./town-field";

/** Two notes together, as a lorry's air horn. */
function sound() {
  const audio = new AudioContext();
  const volume = audio.createGain();
  volume.connect(audio.destination);
  volume.gain.setValueAtTime(0.0001, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.09, audio.currentTime + 0.04);
  volume.gain.setValueAtTime(0.09, audio.currentTime + 0.4);
  volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.6);
  for (const note of [311, 370]) {
    const pipe = new OscillatorNode(audio, { type: "sawtooth", frequency: note });
    pipe.connect(volume);
    pipe.start();
    pipe.stop(audio.currentTime + 0.6);
    pipe.onended = () => void audio.close().catch(() => {});
  }
}

const Flower = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cy={-17} rx={8} ry={15} transform={`rotate(${i * 45})`} fill={i % 2 ? "#ffc93c" : "#ffffff"} />)}
    <circle r={9} fill="#d9573f" />
  </g>
);

/** The painted back of a lorry, wearing the number that is typed. */
function Back({ number, honks }: { number: string; honks: number }) {
  return (
    <svg key={honks} viewBox="0 0 440 470" className={`w-full overflow-visible ${honks ? "horn" : ""}`} aria-hidden="true">
      <ellipse cx={220} cy={456} rx={214} ry={12} fill="#0b1524" />
      <path d="M52 380H124V452H52ZM316 380H388V452H316Z" fill="#0b1524" />
      <path d="M76 380H84V452H76ZM340 380H348V452H340Z" fill="#25364d" />
      <path d="M22 16H418V352H22Z" fill="#f2a33a" />
      <path d="M34 28H406V340H34Z" fill="#1f7a4d" />
      <path d="M34 28H406V104H34Z" fill="#c8402b" />
      <path d={Array.from({ length: 19 }, (_, i) => `M${34 + i * 19.58} 104l9.8 14l9.8-14Z`).join("")} fill="#ffc93c" />
      <text x={220} y={80} textAnchor="middle" fontSize={42} fontWeight={800} fill="#ffffff" textLength={300} lengthAdjust="spacingAndGlyphs">JOY GURU</text>
      <Flower x={84} y={186} /><Flower x={356} y={186} />
      <g textAnchor="middle" fontWeight={800} fill="#ffffff">
        <text x={220} y={176} fontSize={44} textLength={170} lengthAdjust="spacingAndGlyphs">HORN</text>
        <text x={220} y={224} fontSize={44} fill="#ffc93c">OK</text>
        <text x={220} y={270} fontSize={44} textLength={210} lengthAdjust="spacingAndGlyphs">PLEASE</text>
        <text x={220} y={322} fontSize={17} letterSpacing={2}>USE DIPPER AT NIGHT</text>
      </g>
      <path d="M50 296H110M330 296H390" stroke="#ffc93c" strokeWidth={5} strokeLinecap="round" strokeDasharray="0 12" />
      <path d="M10 352H430V396H10Z" fill="#344054" />
      <path d="M24 360H70V386H24ZM370 360H416V386H370Z" fill="#ff5a4d" />
      <path d="M74 360H92V386H74ZM348 360H366V386H348Z" fill="#ffc93c" />
      <rect x={112} y={342} width={216} height={60} rx={6} fill="#ffd23f" stroke="#1c2736" strokeWidth={4} />
      <text x={220} y={383} textAnchor="middle" fontSize={30} fontWeight={700} fill="#1c2736" {...(number.length > 11 && { textLength: 196, lengthAdjust: "spacingAndGlyphs" })}>{number}</text>
    </svg>
  );
}

/** For people with lorries: their number goes on the lorry, and their details to WhatsApp. */
export function Owners() {
  const [form, setForm] = useState({ number: "", tyres: "", town: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [honks, setHonks] = useState(0);
  const set = (key: keyof typeof form) => (value: string) => setForm((last) => ({ ...last, [key]: value }));

  function send(event: FormEvent) {
    event.preventDefault();
    const lorry = readLorry(form);
    setErrors(lorry.errors);
    const wrong = Object.keys(lorry.errors)[0];
    if (wrong) document.getElementById(`lorry-${wrong}`)?.focus();
    else open(whatsapp(lorry.message), "_blank", "noopener");
  }

  return (
    <section id="owners" className="scroll-mt-16 overflow-hidden bg-sidebar text-white">
      <div className="mx-auto grid max-w-[84rem] items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-20 lg:px-12 lg:py-24">
        <div className="mx-auto w-full max-w-[21rem] text-center lg:max-w-[30rem]">
          <Back number={formatVehicle(code(form, "number")).slice(0, 14) || "WB 41 A 1234"} honks={honks} />
          <button type="button" onClick={() => { setHonks((count) => count + 1); sound(); }} className="mt-6 h-11 rounded-control bg-[#ffc93c] px-6 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-[#ffd76b] focus-visible:outline-white">Sound the horn</button>
        </div>
        <form onSubmit={send} onChange={() => setErrors({})} noValidate className="[&_label]:text-white [&_p.text-danger]:text-[#ffaba3]">
          <h2 className="text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance text-white">Own a lorry? Carry our loads.</h2>
          <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-white/80">Brokerage is one fixed amount for the trip, set by the size of the lorry. The freight comes to you straight from the company.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field id="lorry-number" label="Lorry number" placeholder="WB 41 A 1234" value={form.number} onChange={(event) => set("number")(event.target.value)} error={errors.number} maxLength={16} autoComplete="off" autoCapitalize="characters" className="h-12! text-base! uppercase placeholder:normal-case" />
            </div>
            <div>
              <label htmlFor="lorry-tyres" className="mb-1.5 block text-cell font-medium">Tyres</label>
              <select id="lorry-tyres" value={form.tyres} onChange={(event) => set("tyres")(event.target.value)} aria-invalid={errors.tyres ? true : undefined} aria-describedby="lorry-tyres-message" className={`${inputClass} h-12! w-full text-base! ${errors.tyres ? "border-danger" : "border-field"}`}>
                {TYRE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <p id="lorry-tyres-message" aria-live="polite" className={`text-helper text-danger ${errors.tyres ? "mt-1.5" : ""}`}>{errors.tyres}</p>
            </div>
            <TownField id="lorry-town" label="Stands in" value={form.town} onValue={set("town")} error={errors.town} />
          </div>
          <button className={`${sendClass} mt-7 w-full focus-visible:outline-white`}><Icon name="message" className="size-5" />Send my lorry on WhatsApp</button>
        </form>
      </div>
    </section>
  );
}
