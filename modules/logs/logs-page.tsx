"use client";

import { useState } from "react";
import { Badge, DataTable } from "@/components/ui/data-table";
import { Dialog, Facts } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { LoadFailed, Loading } from "@/components/ui/load-state";
import { Tabs } from "@/components/ui/tabs";
import { useRecords } from "@/lib/records";
import { today } from "../transport/ledger/ledger";
import { TwoLines } from "../transport/ledger/ledger-page";
import { KINDS, MAX_LOGS, type Kind, type Log, type Logs } from "./log";

const VIEWS = { all: "All", login: "Logins", change: "Changes", whatsapp: "WhatsApp", error: "Errors" };
const TONES = { login: "info", change: "neutral", whatsapp: "ok", error: "danger" } as const;
const time = (at: string) => new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
const weekAgo = () => new Date(Date.parse(today()) - 6 * 864e5).toISOString().slice(0, 10);

/** Every login, change, WhatsApp message and error in the portal, for the owner. Nothing here can be changed or deleted. */
export function LogsPage({ view }: { view: string }) {
  const [{ from, to }, setDays] = useState(() => ({ from: weekAgo(), to: today() }));
  const { records, failed, load } = useRecords<Logs>(`/api/logs?${new URLSearchParams({ from, to })}`);
  const [open, setOpen] = useState<Log>();
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "all";
  const control = `${inputClass} border-field h-9.5! w-36`;
  const problem = failed && <LoadFailed stale={Boolean(records)} onRetry={load} />;
  const rows = records?.logs.filter(({ kind }) => current === "all" || kind === current) ?? [];
  const people = [...new Set(rows.map(({ who }) => who).filter(Boolean))].sort();

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-cell text-ink-meta">
        <input type="date" value={from} max={to} onChange={({ target }) => target.value && setDays({ from: target.value, to })} aria-label="From date" className={control} />
        to
        <input type="date" value={to} min={from} max={today()} onChange={({ target }) => target.value && setDays({ from, to: target.value })} aria-label="To date" className={control} />
      </div>
      <Tabs label="Type of log" current={current} tabs={VIEWS} href={(key) => `/portal/logs?view=${key}`} />
      {problem}
      {records?.more && <p className="mb-4 rounded-control bg-wait-soft px-4 py-3 text-cell text-wait">Only the latest {MAX_LOGS.toLocaleString("en-IN")} entries are shown. Choose fewer days to see the rest.</p>}
      {!records && !problem && <Loading />}
      {records && (
        <DataTable
          key={current}
          noun={["log", "logs"]}
          icon="report"
          rows={rows}
          columns={[
            { label: "Time", cell: ({ at }) => time(at), value: ({ at }) => time(at), compare: (a, b) => b.id - a.id },
            { label: "User", cell: ({ who, address }) => <TwoLines top={who || "Not logged in"} below={address} />, value: ({ who }) => who || "Not logged in", compare: (a, b) => a.who.localeCompare(b.who) },
            { label: "Type", cell: ({ kind }) => <Badge tone={TONES[kind as Kind]}>{KINDS[kind as Kind]}</Badge>, value: ({ kind }) => KINDS[kind as Kind] },
            { label: "Area", cell: ({ area }) => area, value: ({ area }) => area },
            { label: "What happened", cell: ({ title }) => title, value: ({ title }) => title, compare: (a, b) => a.title.localeCompare(b.title) },
            { label: "Record", cell: ({ record }) => <span title={record}>{record || "–"}</span>, value: ({ record }) => record },
          ]}
          name={({ title, at }) => `${title}, ${time(at)}`}
          emptyHint="Nothing was logged on these days."
          search={{ hint: "Search user, record or details", text: ({ who, title, record, area, address, details }) => [who, title, record, area, address, ...details.flat()].join(" ") }}
          filter={{ label: "All users", options: [...people.map((who): [string, string] => [who, who]), ["-", "Not logged in"]], match: ({ who }, choice) => (choice === "-" ? !who : who === choice) }}
          exportName="system-logs"
          view={setOpen}
        />
      )}
      {open && <LogDialog log={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}

function LogDialog({ log, onClose }: { log: Log; onClose: () => void }) {
  const both = log.kind === "change";
  const cell = "px-5 py-2.5 align-top break-words sm:px-6";
  return (
    <Dialog title={log.title} size="wide" onClose={onClose}>
      {() => (
        <div className="overflow-y-auto">
          <div className="px-5 py-5 sm:px-6">
            <Facts className="grid-cols-2 sm:grid-cols-3" facts={[["Time", time(log.at)], ["User", log.who || "Not logged in"], ["Network address", log.address], ["Type", KINDS[log.kind]], ["Area", log.area], ["Record", log.record]]} />
          </div>
          {log.details.length > 0 && (
            <table className="w-full table-fixed text-left text-cell">
              <thead className="border-y border-line bg-thead text-helper text-ink-meta">
                <tr>
                  <th scope="col" className={`${cell} w-1/4 font-semibold`}>Detail</th>
                  {both && <th scope="col" className={`${cell} font-semibold`}>Before</th>}
                  <th scope="col" className={`${cell} font-semibold`}>{both ? "After" : "Value"}</th>
                </tr>
              </thead>
              <tbody>
                {log.details.map(([label, was, is], i) => (
                  <tr key={i} className="border-b border-line last:border-0">
                    <th scope="row" className={`${cell} font-medium text-ink`}>{label}</th>
                    {both && <td className={`${cell} text-ink-meta`}>{was || "–"}</td>}
                    <td className={`${cell} whitespace-pre-line text-ink`}>{is || "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Dialog>
  );
}
