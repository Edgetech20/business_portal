"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/ui/field";
import { sizesOf, type Texts } from "./content";
import { readLoad, sizeFor } from "./enquiry";
import { SendRequest, useRequest } from "./request-form";
import { SizedLorry } from "./sized-lorry";
import { TownField } from "./town-field";

const RouteMap = dynamic(() => import("@/modules/transport/bookings/map/route-map").then((map) => map.RouteMap), { ssr: false });

type Props = { texts: Texts; from: string; to: string; setFrom: (town: string) => void; setTo: (town: string) => void };

/** A load, drawn on the map and as a lorry while it is typed, and sent to the office as an order request. */
export function Planner({ texts, from, to, setFrom, setTo }: Props) {
  const [material, setMaterial] = useState("");
  const sizes = sizesOf(texts);
  const heaviest = sizes.at(-1)!.tonnes;
  const [tonnes, setTonnes] = useState(Math.min(12, heaviest));
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const { form, errors, ...sending } = useRequest("load", () => {
    const typed = { from, to, material, tonnes: String(tonnes), name, phone };
    return { form: typed, errors: readLoad(typed, texts).errors };
  });
  const size = sizeFor(tonnes, sizes);

  // The map is large, so it is fetched only when it is about to be seen
  const map = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "600px" });
    watch.observe(map.current!);
    return () => watch.disconnect();
  }, []);

  // Looks for the road once typing pauses
  const [towns, setTowns] = useState({ from, to });
  useEffect(() => {
    const wait = setTimeout(() => setTowns({ from, to }), 500);
    return () => clearTimeout(wait);
  }, [from, to]);

  return (
    <section id="plan" className="scroll-mt-16 bg-canvas">
      <div className="mx-auto grid max-w-[84rem] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-14 lg:px-12 lg:py-16">
        <form {...form}>
          <h2 className="text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance">{texts.planTitle}</h2>
          <p className="mt-3 max-w-[40ch] text-base leading-relaxed text-ink-list">{texts.requestText}</p>
          <div className="mt-8 grid grid-cols-2 gap-4">
            <TownField id="load-from" label="From" value={from} onValue={setFrom} error={errors.from} />
            <TownField id="load-to" label="To" value={to} onValue={setTo} error={errors.to} />
            <div className="col-span-2">
              <Field id="load-material" label="Material" placeholder={texts.materialHint} value={material} onChange={(event) => setMaterial(event.target.value)} error={errors.material} maxLength={60} autoComplete="off" className="h-12! text-base!" />
            </div>
          </div>
          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <label htmlFor="load-tonnes" className="text-cell font-medium">Weight</label>
              <output htmlFor="load-tonnes" className="text-2xl font-bold tracking-tight tabular-nums">{tonnes} {tonnes === 1 ? "tonne" : "tonnes"}</output>
            </div>
            <input id="load-tonnes" type="range" min={1} max={heaviest} value={tonnes} onChange={(event) => setTonnes(Number(event.target.value))} aria-valuetext={`${tonnes} tonnes, ${size.tyres}-tyre lorry`} className="mt-2 h-8 w-full" />
          </div>
          <SizedLorry size={size} tonnes={tonnes} />
          <p className="mt-3 text-base text-ink-list"><strong className="font-semibold text-ink">{size.tyres}-tyre lorry</strong>, carries up to about {size.tonnes} tonnes</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field id="load-name" label="Your name" value={name} onChange={(event) => setName(event.target.value)} error={errors.name} maxLength={60} autoComplete="name" className="h-12! text-base!" />
            <Field id="load-phone" label="Mobile number" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} error={errors.phone} maxLength={16} autoComplete="tel" className="h-12! text-base!" />
          </div>
          <SendRequest {...sending} label={texts.requestButton} thanks={texts.requestThanks} icon="truck" />
        </form>
        <div ref={map} className="h-[26rem] overflow-hidden rounded-media bg-steel-1 lg:sticky lg:top-24 lg:h-[min(44rem,calc(100svh-10rem))]">
          {near && <RouteMap routes={[{ ...towns, loadAt: "Pickup", unloadAt: "Drop" }]} unknownTown="Type the nearest large town to see the road." scrolls />}
        </div>
      </div>
    </section>
  );
}
