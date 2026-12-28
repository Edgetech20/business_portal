"use client";

import { useState } from "react";
import { contactHref, isOn, type Site } from "./content";
import { Drive } from "./drive";
import { whatsapp } from "./enquiry";
import { Footer } from "./footer";
import { Owners } from "./owners";
import { Planner } from "./planner";
import { SectionView, type Places, type Tools } from "./section-view";
import { SiteNav, type NavLink } from "./site-nav";

const HEADING = "text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance";

/** The public page. Only Transport is on it. */
export function Website({ startsNight, site: { texts, contacts, ...site }, pictures, tools }: { startsNight: boolean; site: Site; /** Where the pictures are, when not on this site. */ pictures: string; /** Only in the editor: the section being made, with the chosen block. */ tools?: Tools & { section?: number } }) {
  const [showPlan, showOwners] = [isOn(texts.showPlan), isOn(texts.showOwners)];
  const questions = isOn(texts.showQuestions) ? site.questions : [];
  const sections = site.sections.filter(({ active }) => active !== false);
  const [from, setFrom] = useState(texts.fromTown);
  const [to, setTo] = useState(texts.toTown);
  const towns = { from, to, setFrom, setTo };
  const first = (kind: "phone" | "email") => contacts.find((one) => one.kind === kind);
  const phone = first("phone") ?? { id: 0, kind: "phone" as const, label: "", value: texts.phone };
  const email = first("email");
  // A button never leads to a part that is turned off
  const places: Places = { plan: showPlan ? "#plan" : "#contact", owners: showOwners ? "#owners" : "#contact", contact: "#contact", whatsapp: whatsapp("Hello, I am writing from your website.", texts.phone), call: contactHref(phone)!, email: email ? contactHref(email)! : "#contact" };
  const extra = sections.filter(({ design }) => design.look.menu === "yes").map(({ id, title }): [string, string] => [`#section-${id}`, title]);
  const links: [string, string][] = [...(showPlan ? [["#plan", texts.menuPlan]] : []), ...(showOwners ? [["#owners", texts.menuOwners]] : []), ...extra, ...(questions.length ? [["#answers", texts.menuQuestions]] : [])] as [string, string][];
  const menu: NavLink[] = [
    ...(showOwners ? [{ href: "#owners", name: texts.menuOwners }] : []),
    ...extra.slice(0, 3).map(([href, name]) => ({ href, name, extra: true })),
    ...(questions.length ? [{ href: "#answers", name: texts.menuQuestions }] : []),
    // Without the form, the button goes to the contact details
    ...(showPlan ? [{ href: "#contact", name: texts.menuContact }] : []),
  ];
  const plan = () => {
    document.getElementById("plan")?.scrollIntoView();
    document.getElementById("load-material")?.focus({ preventScroll: true });
  };

  return (
    <div className="website">
      <SiteNav links={menu} action={showPlan ? { href: "#plan", name: texts.menuPlan } : { href: "#contact", name: texts.menuContact }} />
      <main id="top">
        <Drive {...towns} texts={texts} startsNight={startsNight} onPlan={showPlan ? plan : undefined} />
        {showPlan && <Planner {...towns} texts={texts} />}
        {showOwners && <Owners texts={texts} />}
        {sections.map(({ id, design }) => <SectionView key={id} id={id} design={design} pictures={pictures} places={places} tools={tools?.section === id ? tools : undefined} sketch={tools?.section === id} />)}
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
      <Footer texts={texts} contacts={contacts} links={links} />
    </div>
  );
}
