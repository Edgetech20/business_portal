"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BusinessYard } from "@/components/brand/business-yard";
import { Barrier, DaySky, Distance, NightSky, Strip } from "@/components/brand/road-scene";
import { Truck } from "@/components/brand/truck";
import { Icon } from "@/components/ui/icon";
import { isNight } from "@/lib/night";
import { Goods, Place } from "./scenery";
import { TownField } from "./town-field";

const STOPS = [
  { name: "Yard" },
  { name: "Loading", title: "It comes to your gate", text: "We book a lorry of the right size from a transporter and send it to your pickup point." },
  { name: "On the road", title: "Day or night, it keeps moving", text: "A small load can share the lorry with others. Each one keeps its own pickup and its own drop." },
  { name: "Delivered", title: "Unloaded where you said", text: "You pay the freight straight to the transporter. Our brokerage comes from them, not from you." },
];
const LAST = STOPS.length - 1;
const TILE = 1200; // the strips and the dashes repeat after this many pixels, or a part of it
/** Heights and widths shared by the things that stand on the road. */
const PLACE = "absolute bottom-0 h-[min(44vw,30svh)] w-[92vw] lg:h-[min(24vw,48svh)] lg:w-[min(52vw,104svh)]";

type Props = { startsNight: boolean; from: string; to: string; setFrom: (town: string) => void; setTo: (town: string) => void; onPlan: () => void };

/** The top of the website: scrolling drives the lorry from the yard to the customer. */
export function Drive({ startsNight, from, to, setFrom, setTo, onPlan }: Props) {
  const track = useRef<HTMLElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ stop: 0, loaded: false, dropped: false });
  const [clockNight, setClockNight] = useState(startsNight);
  // The highway part is the other half of the day, so the lorry drives into the night, or into the morning
  const night = clockNight !== (at.stop === 2);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let now = -1;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const [box, view] = [track.current!.getBoundingClientRect(), scene.current!];
      const part = Math.max(0, Math.min(1, (view.getBoundingClientRect().top - box.top) / (box.height - view.offsetHeight)));
      const goal = still.matches ? Math.round(part * LAST) : part * LAST;
      // The lorry is heavy: it catches up with the page instead of jumping
      now = now < 0 || still.matches || Math.abs(goal - now) < 0.0005 ? goal : now + (goal - now) * 0.14;
      const gone = now * view.offsetWidth * 1.25;
      for (const layer of view.querySelectorAll<HTMLElement>("[data-speed]")) {
        const x = gone * Number(layer.dataset.speed);
        layer.style.translate = `${-(layer.dataset.repeats ? x % TILE : x)}px`;
      }
      view.style.setProperty("--turn", `${(gone / 18).toFixed(2)}rad`);
      const next = { stop: Math.round(now), loaded: now > 1.02, dropped: now > 2.92 };
      setAt((last) => (last.stop === next.stop && last.loaded === next.loaded && last.dropped === next.dropped ? last : next));
      if (now !== goal) frame = requestAnimationFrame(draw);
    };
    const wake = () => void (frame ||= requestAnimationFrame(draw));
    wake();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    const clock = setInterval(() => setClockNight(isNight(Date.now())), 60_000);
    return () => {
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
      cancelAnimationFrame(frame);
      clearInterval(clock);
    };
  }, []);

  const goTo = (stop: number) => {
    const { top, height } = track.current!.getBoundingClientRect();
    scrollTo({ top: scrollY + top - 64 + ((height - scene.current!.offsetHeight) * stop) / LAST });
  };
  const plan = (event: FormEvent) => {
    event.preventDefault();
    onPlan();
  };
  const shown = (stop: number) => `absolute inset-x-0 top-0 transition-[opacity,translate,visibility] duration-500 ${at.stop === stop ? "" : `invisible opacity-0 ${at.stop > stop ? "-translate-y-6" : "translate-y-6"}`}`;
  const heading = "max-w-[13ch] text-[clamp(2.25rem,min(5.2vw,8.6svh),4.75rem)] leading-[1.02] font-bold tracking-[-0.03em] text-balance text-ink in-[.night]:text-white";
  const words = "mt-4 max-w-[38ch] text-base leading-relaxed text-pretty text-ink-list in-[.night]:text-white/85 lg:text-lg";

  return (
    <section ref={track} className="relative h-[460svh]" aria-label="How a load travels">
      <div ref={scene} className={`drive sticky top-16 h-[calc(100svh-4rem)] overflow-hidden ${night ? "night" : ""}`}>
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-0 bg-[linear-gradient(#8fd0f7,#c9e9fc_45%,#fff1d6_78%,#ffe6bd)]" />
          <div className="absolute inset-0 bg-[linear-gradient(#101d31,#2a4568)] opacity-0 transition-opacity duration-900 in-[.night]:opacity-100" />
          <div className="scene vivid absolute inset-0" style={{ background: "none" }}>
            <NightSky />
            <DaySky />
            <div data-speed={0.12} data-repeats className="absolute inset-x-0 bottom-16 h-80 lg:bottom-24"><Strip id="distance" className="bottom-0"><Distance /></Strip></div>
            <div data-speed={0.6} data-repeats className="scene-barrier absolute inset-x-0 bottom-16 h-80 lg:bottom-24"><Strip id="barrier" className="bottom-0"><Barrier /></Strip></div>
          </div>
          <div data-speed={1} className="absolute inset-x-0 bottom-15 h-0 lg:bottom-23">
            <div className={`${PLACE} left-[4vw] lg:left-[46vw]`}><BusinessYard slug="transport" /></div>
            {(["factory", "highway", "warehouse"] as const).map((name, i) => (
              <div key={name} className={`${PLACE} left-(--at) lg:left-[calc(var(--at)+42vw)]`} style={{ "--at": `${(i + 1) * 125 + 4}vw` } as React.CSSProperties}><Place name={name} /></div>
            ))}
            {[[1, !at.loaded], [3, at.dropped]].map(([stop, out]) => (
              <div key={Number(stop)} className="absolute -bottom-1 left-[calc(var(--at)+76vw)] h-[4.5vw] min-h-9 w-[6vw] min-w-12 [--aboard:-46vw] lg:left-[calc(var(--at)+45vw)] lg:[--aboard:-20vw]" style={{ "--at": `${Number(stop) * 125}vw` } as React.CSSProperties}>
                <Goods aboard={!out} />
              </div>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 h-16 overflow-hidden border-t-4 border-ink-meta bg-linear-to-b from-ink-list to-ink-body lg:h-24">
            <div className="mt-1.5 h-0.5 bg-steel-2" />
            <div data-speed={1} data-repeats className="absolute bottom-4 left-0 h-1 w-[calc(100%+1200px)] bg-[repeating-linear-gradient(90deg,var(--color-canvas)_0_80px,transparent_80px_200px)] lg:bottom-7 lg:h-1.5" />
          </div>
          <Truck line="TRANSPORT" className="panel-truck absolute bottom-10 left-[3vw] w-[66vw] max-w-96 lg:bottom-14 lg:left-[4vw] lg:w-[min(40vw,76svh)] lg:max-w-none" />
        </div>

        <div className="relative mx-auto h-full max-w-[84rem] px-5 pt-[min(7svh,4rem)] sm:px-8 lg:px-12">
          <div className="relative lg:max-w-[42rem]">
            <div className={shown(0)} inert={at.stop !== 0}>
              <h1 className={heading}>Tell us the load. We bring the lorry.</h1>
              <p className={words}>Joy Guru Transport in Burdwan finds and books the right lorry for your goods and your route.</p>
              <form onSubmit={plan} className="mt-6 grid max-w-[36rem] grid-cols-2 gap-2 rounded-media bg-canvas p-2 shadow-[0_12px_32px_rgb(20_36_58/0.16)] sm:grid-cols-[1fr_1fr_auto] sm:items-end lg:mt-8">
                <TownField id="start-from" label="From" value={from} onValue={setFrom} plain />
                <TownField id="start-to" label="To" value={to} onValue={setTo} plain />
                <button className="col-span-2 flex h-12 items-center justify-center rounded-control bg-primary px-6 text-[0.9375rem] font-semibold text-white transition-colors hover:bg-primary-deep active:bg-navy sm:col-span-1 sm:h-14">Plan this load</button>
              </form>
            </div>
            {STOPS.map(({ title, text }, stop) => title && (
              <div key={title} className={shown(stop)}>
                <h2 className={heading}>{title}</h2>
                <p className={words}>{text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Milestones along the road */}
        <ol className="absolute right-12 bottom-4 hidden gap-1 rounded-control bg-ink-body p-1 lg:flex">
          {STOPS.map(({ name }, stop) => (
            <li key={name}>
              <button type="button" onClick={() => goTo(stop)} aria-current={at.stop === stop ? "step" : undefined} className="h-10 rounded-[5px] px-4 text-sm font-medium text-white/75 transition-colors hover:text-white focus-visible:outline-white aria-[current=step]:bg-[#ffc93c] aria-[current=step]:text-ink">{name}</button>
            </li>
          ))}
        </ol>
        <p className={`absolute right-4 bottom-5.5 flex items-center gap-1 text-sm font-medium text-white transition-opacity duration-300 lg:right-auto lg:bottom-1 lg:left-12 ${at.stop ? "opacity-0" : ""}`} aria-hidden="true">
          Scroll to drive <Icon name="down" className="size-4" />
        </p>
      </div>
    </section>
  );
}
