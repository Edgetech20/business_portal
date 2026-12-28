"use client";

import { useState } from "react";
import { Plate } from "@/components/brand/plate";
import { formatPhone } from "@/modules/transport/contact";
import { RichText } from "@/components/ui/rich-text";
import type { Site } from "./content";
import { Drive } from "./drive";
import { Owners } from "./owners";
import { Planner } from "./planner";

const HEADING = "text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance";

/** The public page. Only Transport is on it. */
export function Website({ startsNight, site: { texts, questions, sections }, pictures }: { startsNight: boolean; site: Site; /** Where the pictures are, when not on this site. */ pictures: string }) {
  const [from, setFrom] = useState(texts.fromTown);
  const [to, setTo] = useState(texts.toTown);
  const towns = { from, to, setFrom, setTo };
  const call = { href: `tel:+91${texts.phone}`, text: formatPhone(texts.phone) };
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
            <a href="#owners" className="flex h-11 items-center rounded-control px-2 text-ink-list max-[22rem]:hidden transition-colors hover:text-primary-deep sm:px-3">{texts.menuOwners}</a>
            {questions.length > 0 && <a href="#answers" className="flex h-11 items-center rounded-control px-3 text-ink-list transition-colors hover:text-primary-deep max-md:hidden">{texts.menuQuestions}</a>}
            <a href={call.href} className="flex h-11 items-center rounded-control px-3 text-ink tabular-nums hover:text-primary-deep max-md:hidden">{call.text}</a>
            <a href="#plan" className="ml-1 flex h-11 items-center rounded-control bg-primary px-3.5 font-semibold text-white transition-colors hover:bg-primary-deep active:bg-navy sm:px-5">{texts.menuPlan}</a>
          </nav>
        </div>
      </header>
      <main id="top">
        <Drive {...towns} texts={texts} startsNight={startsNight} onPlan={plan} />
        <Planner {...towns} texts={texts} />
        <Owners texts={texts} />
        {sections.map(({ id, title, text, image, alt }, i) => (
          <section key={id} className={i % 2 ? "bg-chrome" : "bg-canvas"}>
            <div className={`mx-auto grid max-w-[84rem] items-center gap-10 px-5 py-16 sm:px-8 lg:gap-16 lg:px-12 lg:py-24 ${image ? "lg:grid-cols-2" : ""}`}>
              <div>
                <h2 className={`max-w-[20ch] ${HEADING}`}>{title}</h2>
                <RichText html={text} className="mt-5 max-w-[62ch] space-y-3 text-base leading-relaxed text-ink-list lg:text-lg" />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {image && <img src={`${pictures}/api/site/image/${id}?${image}`} alt={alt} loading="lazy" className={`max-h-[34rem] w-full rounded-media object-cover ${i % 2 ? "lg:order-first" : ""}`} />}
            </div>
          </section>
        ))}
        {questions.length > 0 && (
          <section id="answers" className="scroll-mt-16 border-t border-line bg-chrome">
            <div className="mx-auto max-w-[84rem] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
              <h2 className={`max-w-[16ch] ${HEADING}`}>{texts.questionsTitle}</h2>
              <dl className="mt-10 grid gap-x-16 md:grid-cols-2">
                {questions.map(({ id, question, answer }) => (
                  <div key={id} className="border-t border-steel-2 py-6">
                    <dt className="text-xl font-semibold text-ink">{question}</dt>
                    <dd className="mt-2 max-w-[52ch] text-base leading-relaxed text-ink-list">{answer}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}
      </main>
      <footer className="bg-sidebar text-white">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-end justify-between gap-x-12 gap-y-8 px-5 py-12 sm:px-8 lg:px-12">
          <address className="not-italic">
            <p className="text-xl font-semibold">Joy Guru Transport</p>
            <p className="mt-2 text-white/80">{texts.address}</p>
            <a href={call.href} className="mt-3 block text-2xl font-semibold tabular-nums underline-offset-4 hover:underline">{call.text}</a>
            {texts.email && <a href={`mailto:${texts.email}`} className="mt-1 block underline-offset-4 hover:underline">{texts.email}</a>}
          </address>
          <p className="max-w-[40ch] text-helper text-white/65">Map data: © OpenStreetMap contributors, DataMeet, GeoNames, Natural Earth. Distances are close estimates.</p>
        </div>
      </footer>
    </div>
  );
}
