"use client";

import { useState } from "react";
import { Plate } from "@/components/brand/plate";
import { formatPhone } from "@/modules/transport/contact";
import { Drive } from "./drive";
import { OFFICE } from "./enquiry";
import { Owners } from "./owners";
import { Planner } from "./planner";

const ANSWERS = [
  ["What do you need from me?", "Where to pick up, where to drop, what the goods are and how heavy. A call or a WhatsApp message is enough."],
  ["Who do I pay?", "The transporter whose lorry carries your goods. The freight is settled between the two of you."],
  ["What does Joy Guru charge me?", "Nothing. The transporter pays our brokerage for the booking."],
  ["What if my load does not fill a lorry?", "It can share one. A lorry can take up to six loads, each with its own pickup and drop."],
];

/** The public page. Only Transport is on it. */
export function Website({ startsNight }: { startsNight: boolean }) {
  const [from, setFrom] = useState("Burdwan");
  const [to, setTo] = useState("Patna");
  const towns = { from, to, setFrom, setTo };
  const call = OFFICE.phone && { href: `tel:+91${OFFICE.phone}`, text: formatPhone(OFFICE.phone) };
  const plan = () => {
    document.getElementById("plan")?.scrollIntoView();
    document.getElementById("load-material")?.focus({ preventScroll: true });
  };

  return (
    <div className="website">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas">
        <div className="mx-auto flex h-16 max-w-[84rem] items-center gap-2 px-4 sm:px-8 lg:px-12">
          <a href="#top" className="flex items-center gap-3" aria-label="Joy Guru Transport, top of the page"><Plate className="text-lg" /><span className="font-semibold text-ink max-sm:hidden">Transport</span></a>
          <nav className="ml-auto flex items-center gap-1 text-[0.9375rem] font-medium whitespace-nowrap">
            <a href="#owners" className="flex h-11 items-center rounded-control px-2 text-ink-list max-[22rem]:hidden transition-colors hover:text-primary-deep sm:px-3">Lorry owners</a>
            <a href="#answers" className="flex h-11 items-center rounded-control px-3 text-ink-list transition-colors hover:text-primary-deep max-md:hidden">Questions</a>
            {call && <a href={call.href} className="flex h-11 items-center rounded-control px-3 text-ink tabular-nums hover:text-primary-deep max-md:hidden">{call.text}</a>}
            <a href="#plan" className="ml-1 flex h-11 items-center rounded-control bg-primary px-3.5 font-semibold text-white transition-colors hover:bg-primary-deep active:bg-navy sm:px-5">Plan a load</a>
          </nav>
        </div>
      </header>
      <main id="top">
        <Drive {...towns} startsNight={startsNight} onPlan={plan} />
        <Planner {...towns} />
        <Owners />
        <section id="answers" className="scroll-mt-16 bg-chrome">
          <div className="mx-auto max-w-[84rem] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
            <h2 className="max-w-[16ch] text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance">Plain answers before you book</h2>
            <dl className="mt-10 grid gap-x-16 md:grid-cols-2">
              {ANSWERS.map(([question, answer]) => (
                <div key={question} className="border-t border-steel-2 py-6">
                  <dt className="text-xl font-semibold text-ink">{question}</dt>
                  <dd className="mt-2 max-w-[52ch] text-base leading-relaxed text-ink-list">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <footer className="bg-sidebar text-white">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-end justify-between gap-x-12 gap-y-8 px-5 py-12 sm:px-8 lg:px-12">
          <address className="not-italic">
            <p className="text-xl font-semibold">Joy Guru Transport</p>
            <p className="mt-2 text-white/80">{OFFICE.address}</p>
            {call && <a href={call.href} className="mt-3 block text-2xl font-semibold tabular-nums underline-offset-4 hover:underline">{call.text}</a>}
            {OFFICE.email && <a href={`mailto:${OFFICE.email}`} className="mt-1 block underline-offset-4 hover:underline">{OFFICE.email}</a>}
          </address>
          <p className="max-w-[40ch] text-helper text-white/65">Map data: © OpenStreetMap contributors, DataMeet, GeoNames, Natural Earth. Distances are close estimates.</p>
        </div>
      </footer>
    </div>
  );
}
