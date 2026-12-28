"use client";

import { useRef, useState } from "react";
import { secondaryClass } from "@/components/ui/button";
import { Dialog, Facts } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { RailButton } from "@/components/ui/rail-button";
import { useRecords } from "@/lib/records";
import { findRows, NO_FILTER, pageNumbers, toCsv } from "@/lib/rows";
import { today } from "../transport/ledger/ledger";
import { KINDS, MAX_LOGS, type Kind, type Log, type Logs } from "./log";

type View = Kind | "all";
const VIEWS: Record<View, { name: string; icon: IconName; tone: string }> = {
  all: { name: "All activity", icon: "history", tone: "#475467" },
  login: { name: "Logins", icon: "key", tone: "#2865ae" },
  change: { name: "Changes", icon: "edit", tone: "#6d43b8" },
  whatsapp: { name: "WhatsApp", icon: "message", tone: "#1b7044" },
  error: { name: "Errors", icon: "cancel", tone: "#b83232" },
};
const RANGES: Record<number, string> = { 1: "Today", 7: "7 days", 30: "30 days" };
const SIZES = [10, 25, 50, 100];
const INDIA = { timeZone: "Asia/Kolkata" } as const;
const clock = (at: string) => new Date(at).toLocaleTimeString("en-IN", { ...INDIA, hour: "numeric", minute: "2-digit" });
const full = (at: string) => new Date(at).toLocaleString("en-IN", { ...INDIA, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
const dayOf = (at: string) => new Date(at).toLocaleDateString("en-CA", INDIA); // as 2026-12-28
const daysAgo = (days: number) => new Date(Date.parse(today()) - days * 864e5).toISOString().slice(0, 10);
const nameOfDay = (day: string) => (day === today() ? "Today" : day === daysAgo(1) ? "Yesterday" : new Date(day).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }));
const whoOf = (log: Log) => log.who || "Not logged in";
const wordsOf = ({ who, title, record, area, address, details }: Log) => [who, title, record, area, address, ...details.flat()].join(" ");

/** Every login, change, WhatsApp message and error in the portal, for the owner. Nothing here can be changed or deleted. */
export function LogsPage({ view: start }: { view: string }) {
  const [{ from, to }, setDays] = useState(() => ({ from: daysAgo(6), to: today() }));
  const { records, failed, load } = useRecords<Logs>(`/api/logs?${new URLSearchParams({ from, to })}`);
  const [view, setView] = useState<View>(Object.hasOwn(VIEWS, start) ? (start as View) : "all");
  const [words, setWords] = useState("");
  const [who, setWho] = useState("");
  const [area, setArea] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(SIZES[0]);
  const [chosen, setChosen] = useState(0);
  const [popup, setPopup] = useState(false); // on small screens the entry opens over the list
  const list = useRef<HTMLDivElement>(null);

  const logs = records?.logs ?? [];
  // The counts at the side follow the search and the filters
  const matching = findRows(logs, { ...NO_FILTER, words }, { text: wordsOf }).filter((log) => (!who || whoOf(log) === who) && (!area || log.area === area));
  const found = view === "all" ? matching : matching.filter(({ kind }) => kind === view);
  const pages = Math.max(1, Math.ceil(found.length / size));
  const current = Math.min(page, pages);
  const shown = found.slice((current - 1) * size, current * size);
  const open = shown.find(({ id }) => id === chosen) ?? shown[0];
  const namesOf = (name: (log: Log) => string, keep: string) => [...new Set([...logs.map(name), keep].filter(Boolean))].sort();
  const count = (key: View) => (key === "all" ? matching.length : matching.filter(({ kind }) => kind === key).length);
  const range = to === today() ? Object.keys(RANGES).find((days) => daysAgo(Number(days) - 1) === from) : undefined;
  const control = `${inputClass} border-field h-9.5!`;

  const turn = (next: number) => { setPage(next); setChosen(0); list.current?.scrollTo({ top: 0 }); };
  const narrow = (run: () => void) => { run(); turn(1); };
  const clear = () => narrow(() => { setWords(""); setWho(""); setArea(""); });
  function choose(id: number) {
    setChosen(id);
    if (!matchMedia("(width >= 64rem)").matches) setPopup(true);
  }
  function save() {
    const csv = toCsv([["Time", "User", "Network address", "Type", "Area", "What happened", "Record", "Details"], ...found.map((log) => [full(log.at), whoOf(log), log.address, KINDS[log.kind], log.area, log.title, log.record, log.details.map(([label, was, is]) => (log.kind === "change" ? `${label}: ${was || "–"} → ${is || "–"}` : `${label}: ${is}`)).join("; ")])]);
    // The mark at the start tells Excel the file is UTF-8
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `system-logs-${from}-to-${to}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="mt-1.5 flex min-h-0 flex-1 flex-col border-t border-line bg-canvas">
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2 lg:px-7.5">
        <h1 className="mr-auto text-section text-ink">System Logs</h1>
        <div role="group" aria-label="Days" className="flex rounded-control bg-band p-1">
          {Object.entries(RANGES).map(([days, name]) => <button key={days} type="button" aria-pressed={range === days} onClick={() => narrow(() => setDays({ from: daysAgo(Number(days) - 1), to: today() }))} className="h-7.5 rounded-[5px] px-3 text-cell font-medium whitespace-nowrap text-ink-meta transition-colors hover:text-ink aria-pressed:bg-canvas aria-pressed:text-ink aria-pressed:shadow-card">{name}</button>)}
        </div>
        <div className="flex items-center gap-2 text-cell text-ink-meta max-sm:w-full">
          <input type="date" value={from} max={to} onChange={({ target }) => target.value && narrow(() => setDays({ from: target.value, to }))} aria-label="From date" className={`${control} w-36 max-sm:flex-1`} />
          to
          <input type="date" value={to} min={from} max={today()} onChange={({ target }) => target.value && narrow(() => setDays({ from, to: target.value }))} aria-label="To date" className={`${control} w-36 max-sm:flex-1`} />
        </div>
        <button type="button" disabled={!found.length} onClick={save} className={`${secondaryClass} disabled:opacity-45 max-sm:w-full`}><Icon name="download" className="size-4" />Export</button>
      </div>
      {failed && <div className="p-4 pb-0"><LoadFailed stale={Boolean(records)} onRetry={load} /></div>}
      {!records ? !failed && <div className="p-4 lg:p-7.5"><Loading /></div> : (
        <div className="flex min-h-0 flex-1 max-lg:flex-col">
          <nav aria-label="Type of log" className="flex shrink-0 gap-1 overflow-x-auto border-line bg-thead p-2 [scrollbar-width:none] max-lg:border-b lg:flex-col lg:border-r xl:w-56 xl:p-3">
            {(Object.keys(VIEWS) as View[]).map((key) => <RailButton key={key} {...VIEWS[key]} note={count(key).toLocaleString("en-IN")} current={key === view} onClick={() => narrow(() => { setView(key); history.replaceState(null, "", `?view=${key}`); })} />)}
          </nav>
          <section aria-label="Entries" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex flex-wrap gap-2.5 border-b border-line px-4 py-3 lg:px-5">
              <div className="relative min-w-52 flex-1 max-sm:basis-full">
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-meta" />
                <input type="search" value={words} onChange={({ target }) => narrow(() => setWords(target.value))} aria-label="Search logs" placeholder="Search user, record or details" className={`${control} w-full pl-9!`} />
              </div>
              <select aria-label="User" value={who} onChange={({ target }) => narrow(() => setWho(target.value))} className={`${control} max-sm:flex-1`}><option value="">All users</option>{namesOf(whoOf, who).map((one) => <option key={one}>{one}</option>)}</select>
              <select aria-label="Area" value={area} onChange={({ target }) => narrow(() => setArea(target.value))} className={`${control} max-sm:flex-1`}><option value="">All areas</option>{namesOf((log) => log.area, area).map((one) => <option key={one}>{one}</option>)}</select>
            </div>
            {records.more && <p className="border-b border-line bg-wait-soft px-5 py-2.5 text-cell text-wait">Only the latest {MAX_LOGS.toLocaleString("en-IN")} entries are shown. Choose fewer days to see the rest.</p>}
            <div ref={list} className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
              {shown.map((log, i) => {
                const { icon, tone } = VIEWS[log.kind];
                const day = dayOf(log.at);
                return (
                  <div key={log.id}>
                    {(i === 0 || dayOf(shown[i - 1].at) !== day) && <h2 className="sticky top-0 z-10 border-b border-line bg-thead px-4 py-2 text-helper font-semibold text-ink-list lg:px-5">{nameOfDay(day)}</h2>}
                    <button type="button" onClick={() => choose(log.id)} aria-current={log === open ? "true" : undefined} style={{ "--tone": tone } as React.CSSProperties} className="relative flex w-full items-center gap-3.5 border-b border-line px-4 py-2.5 text-left transition-colors hover:bg-thead focus-visible:-outline-offset-2 lg:px-5 lg:aria-[current]:bg-(--tone)/7 lg:aria-[current]:shadow-[inset_3px_0_0_var(--tone)]">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-(--tone)/12 text-(--tone)"><Icon name={icon} className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-cell font-semibold text-ink">{log.title}{log.record && <span className="font-normal text-ink-list"> · {log.record}</span>}</span>
                        <span className="block truncate text-helper text-ink-meta">{whoOf(log)} · {log.area}</span>
                      </span>
                      <time dateTime={log.at} className="shrink-0 text-helper text-ink-meta tabular-nums">{clock(log.at)}</time>
                    </button>
                  </div>
                );
              })}
              {!shown.length && (
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <span className="flex size-12 items-center justify-center rounded-media bg-band-blue text-primary"><Icon name={VIEWS[view].icon} className="size-5" /></span>
                  <p className="mt-4 text-section text-ink">{view === "error" && !words && !who && !area ? "No errors on these days" : "Nothing found on these days"}</p>
                  {(words || who || area) && <button type="button" onClick={clear} className={`${secondaryClass} mt-4`}>Clear search and filters</button>}
                </div>
              )}
            </div>
            {shown.length > 0 && (
              <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line px-4 py-2 text-cell text-ink-meta lg:px-5">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <p role="status" className="tabular-nums">{(current - 1) * size + 1} to {(current - 1) * size + shown.length} of {found.length.toLocaleString("en-IN")}</p>
                  <label className="flex items-center gap-2">Rows per page<select value={size} onChange={({ target }) => narrow(() => setSize(Number(target.value)))} className={`${control} px-2!`}>{SIZES.map((rows) => <option key={rows}>{rows}</option>)}</select></label>
                </div>
                <nav aria-label="Pages" className="flex items-center gap-1">
                  <button type="button" disabled={current === 1} onClick={() => turn(current - 1)} aria-label="Previous page" className={PAGE}><Icon name="arrow" className="size-4" /></button>
                  {pageNumbers(current, pages).map((number, i) => (number ? <button key={number} type="button" onClick={() => turn(number)} aria-label={`Page ${number}`} aria-current={number === current ? "page" : undefined} className={`${PAGE} aria-[current]:bg-primary aria-[current]:text-white`}>{number}</button> : <span key={`gap ${i}`} aria-hidden="true">…</span>))}
                  <button type="button" disabled={current === pages} onClick={() => turn(current + 1)} aria-label="Next page" className={PAGE}><Icon name="arrow" className="size-4 rotate-180" /></button>
                </nav>
              </div>
            )}
          </section>
          {open && <aside aria-label="Chosen entry" className="w-[24rem] shrink-0 overflow-y-auto [scrollbar-width:none] border-l border-line bg-chrome max-lg:hidden xl:w-[28rem]"><Entry key={open.id} log={open} /></aside>}
        </div>
      )}
      {popup && open && <Dialog title={KINDS[open.kind]} onClose={() => setPopup(false)}>{() => <div className="overflow-y-auto"><Entry log={open} /></div>}</Dialog>}
    </main>
  );
}

const PAGE = "flex h-9 min-w-9 items-center justify-center rounded-control px-1.5 font-medium text-ink-list tabular-nums transition-colors hover:bg-band disabled:opacity-35";

/** Everything known about one entry, with what it changed. */
function Entry({ log }: { log: Log }) {
  const { icon, tone } = VIEWS[log.kind];
  return (
    <div style={{ "--tone": tone } as React.CSSProperties}>
      <div className="flex items-center gap-3.5 border-b border-line bg-(--tone)/8 px-5 py-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-(--tone) text-white"><Icon name={icon} className="size-5" /></span>
        <div className="min-w-0"><h2 className="text-section text-ink">{log.title}</h2><p className="text-cell text-ink-list">{full(log.at)}</p></div>
      </div>
      <div className="border-b border-line bg-canvas p-5"><Facts facts={[["User", whoOf(log)], ["Network address", log.address], ["Type", KINDS[log.kind]], ["Area", log.area], ...(log.record ? [["Record", log.record] as [string, string]] : [])]} /></div>
      {log.details.length > 0 && (
        <div className="p-5">
          <h3 className="text-body font-semibold text-ink">{log.kind === "change" ? "What changed" : "Details"}</h3>
          <dl className="mt-3 space-y-2.5">
            {log.details.map(([label, was, is], i) => (
              <div key={i} className="overflow-hidden rounded-control border border-line bg-canvas text-cell wrap-anywhere">
                <dt className="px-3.5 pt-2.5 pb-1.5 text-helper font-medium text-ink-meta">{label}</dt>
                {log.kind === "change" ? (
                  <>
                    {was && <dd className="flex gap-2.5 bg-danger-soft px-3.5 py-2 text-danger"><span aria-hidden="true">−</span><span className="sr-only">Before: </span><span className="whitespace-pre-line">{was}</span></dd>}
                    {is && <dd className="flex gap-2.5 bg-ok-soft px-3.5 py-2 text-ok"><span aria-hidden="true">+</span><span className="sr-only">After: </span><span className="whitespace-pre-line">{is}</span></dd>}
                  </>
                ) : <dd className="px-3.5 pb-2.5 whitespace-pre-line text-ink">{is || was || "–"}</dd>}
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
