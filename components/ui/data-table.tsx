"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { findRows, NO_FILTER, pageNumbers, toCsv, type Filter } from "@/lib/rows";
import { Button, secondaryClass } from "./button";
import { Icon, type IconName } from "./icon";

const SIZES = [10, 25, 50, 100];
const CELL = "px-2.5 first:pl-5 last:pr-5";
const CONTROL = "h-9.5 rounded-control border border-field bg-canvas text-cell text-ink outline-none transition-colors duration-150 focus:border-primary focus:ring-3 focus:ring-primary/15";
const ROW_BUTTON = "inline-flex size-9 items-center justify-center rounded-control text-ink-meta transition-colors duration-150";

export type Column<Row> = {
  label: string;
  cell: (row: Row) => ReactNode;
  /** Plain value for the exported file. */
  value: (row: Row) => string | number;
  /** Makes the heading a sort button. */
  compare?: (a: Row, b: Row) => number;
  /** For amounts and counts. */
  right?: boolean;
};

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "ok" : "neutral"}>{active ? "Active" : "Inactive"}</Badge>;
}

const TONES = { ok: "bg-ok-soft text-ok", wait: "bg-wait-soft text-wait", info: "bg-band-blue text-primary-deep", danger: "bg-danger-soft text-danger", neutral: "bg-band text-ink-list" };
export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-helper font-medium whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

export const statusColumn: Column<{ active: boolean }> = {
  label: "Status",
  cell: ({ active }) => <ActiveBadge active={active} />,
  value: ({ active }) => (active ? "Active" : "Inactive"),
};
export const statusFilter = {
  label: "All statuses",
  options: [["active", "Active"], ["inactive", "Inactive"]] as [string, string][],
  match: ({ active }: { active: boolean }, choice: string) => active === (choice === "active"),
};

type Props<Row> = {
  /** Singular and plural, as in ["party", "parties"] */
  noun: [string, string];
  icon: IconName;
  rows: Row[];
  /** The first column names the row. */
  columns: Column<Row>[];
  name: (row: Row) => string;
  /** Said when there are no rows at all. */
  emptyHint: string;
  title?: string;
  search?: { hint: string; text: (row: Row) => string };
  filter?: { label: string; options: [value: string, text: string][]; match: (row: Row, choice: string) => boolean };
  /** Adds a From and To date filter. */
  date?: (row: Row) => string;
  /** File name. Adds Export, the column menu and row selection. */
  exportName?: string;
  /** Buttons shown while rows are selected. */
  bulk?: { label: string; run: (rows: Row[]) => void }[];
  /** The row just added: filters are cleared and its page is opened, so it can be seen. */
  added?: number;
  onAdd?: () => void;
  /** Used in place of "Add" and the noun. */
  addLabel?: string;
  /** Opens a row: a link, or something to run. */
  view?: string | ((row: Row) => void);
  onDelete?: (row: Row) => void;
  /** Shown above the table, worked out from the rows the search and filters leave. */
  above?: (found: Row[]) => ReactNode;
  /** Extra button on each row. */
  action?: (row: Row) => ReactNode;
};

/** White card holding a list, with every feature from section 8 of design.md that the caller switches on. */
export function DataTable<Row extends { id: number }>(props: Props<Row>) {
  const { noun: [one, many], icon, rows, columns, name, title, emptyHint, search, filter: choices, date, exportName, bulk = [], added, onAdd, addLabel, view, onDelete, above, action } = props;
  const [filter, setFilter] = useState(NO_FILTER);
  const [sort, setSort] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(SIZES[0]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [seen, setSeen] = useState(added);
  const menu = useId();
  const rules = { text: search?.text, match: choices?.match, date };

  if (added !== seen) {
    setSeen(added);
    setFilter(NO_FILTER);
    setSort(0);
    setPage(Math.floor(findRows(rows, NO_FILTER, { compare: columns[0].compare }).findIndex(({ id }) => id === added) / size) + 1);
  }

  const found = findRows(rows, filter, { ...rules, compare: columns[sort].compare });
  const pages = Math.max(1, Math.ceil(found.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  const shown = found.slice(start, start + size);
  const picked = found.filter(({ id }) => selected.includes(id));
  const allPicked = shown.length > 0 && shown.every(({ id }) => selected.includes(id));
  const visible = columns.filter(({ label }) => !hidden.includes(label));
  const hasActions = Boolean(view || onDelete || action);

  function change(next: Partial<Filter>) {
    setFilter({ ...filter, ...next });
    setPage(1);
    setSelected([]);
  }

  function exportRows(list: Row[]) {
    const csv = toCsv([visible.map(({ label }) => label), ...list.map((row) => visible.map(({ value }) => value(row)))]);
    // The mark at the start tells Excel the file is UTF-8
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `${exportName}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const toolbar = title || search || choices || date || exportName || onAdd;
  return (
    <>
    {above?.(found)}
    <section className="min-w-0 overflow-clip rounded-table bg-canvas shadow-card" aria-label={title ?? many}>
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-4">
          {title && <h2 className="mr-auto text-section">{title}</h2>}
          {search && (
            <div className="relative min-w-0 flex-1 basis-full sm:max-w-72 sm:basis-52">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-meta" />
              <input type="search" value={filter.words} onChange={(event) => change({ words: event.target.value })} aria-label={`Search ${many}`} placeholder={search.hint} className={`${CONTROL} w-full pr-3 pl-9 placeholder:text-ink-meta`} />
            </div>
          )}
          {choices && (
            <select value={filter.choice} onChange={(event) => change({ choice: event.target.value })} aria-label="Filter" className={`${CONTROL} px-2.5`}>
              <option value="">{choices.label}</option>
              {choices.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          )}
          {date && (
            <div className="flex items-center gap-2 text-cell text-ink-meta">
              <input type="date" value={filter.from} max={filter.to || undefined} onChange={(event) => change({ from: event.target.value })} aria-label="From date" className={`${CONTROL} w-33 px-2.5`} />
              to
              <input type="date" value={filter.to} min={filter.from || undefined} onChange={(event) => change({ to: event.target.value })} aria-label="To date" className={`${CONTROL} w-33 px-2.5`} />
            </div>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            {exportName && (
              <>
                <button type="button" popoverTarget={menu} className={secondaryClass}><Icon name="columns" className="size-4" />Columns</button>
                <div id={menu} popover="auto" className="menu-pop w-52 rounded-media border border-line bg-canvas p-2 text-cell shadow-lg">
                  {columns.slice(1).map(({ label }) => (
                    <label key={label} className="flex h-9 items-center gap-2.5 rounded-control px-2.5 hover:bg-chrome">
                      <input type="checkbox" checked={!hidden.includes(label)} onChange={() => setHidden(hidden.includes(label) ? hidden.filter((one) => one !== label) : [...hidden, label])} className="size-4" />
                      {label}
                    </label>
                  ))}
                </div>
                <button type="button" disabled={!found.length} onClick={() => exportRows(found)} className={`${secondaryClass} disabled:opacity-45`}><Icon name="download" className="size-4" />Export</button>
              </>
            )}
            {onAdd && <Button onClick={onAdd}><Icon name="plus" className="size-4" />{addLabel ?? `Add ${one}`}</Button>}
          </div>
        </div>
      )}

      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-line bg-band-blue px-5 py-2.5 text-cell">
          <p className="mr-auto font-medium text-ink">{picked.length} selected</p>
          {bulk.map(({ label, run }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                run(picked);
                setSelected([]);
              }}
              className={secondaryClass}
            >
              {label}
            </button>
          ))}
          <button type="button" onClick={() => exportRows(picked)} className={secondaryClass}>Export selected</button>
          <button type="button" onClick={() => setSelected([])} className="h-9.5 rounded-control px-3 font-medium text-ink-list hover:bg-canvas">Clear</button>
        </div>
      )}

      {shown.length ? (
        // relative keeps the hidden heading text inside the scrolling area
        <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={`${title ?? many} table`}>
          <table className="w-full text-left text-cell font-[450] whitespace-nowrap">
            <thead className="border-y border-line bg-thead text-helper text-ink-meta">
              <tr className="h-11">
                {exportName && (
                  <th scope="col" className={`${CELL} w-10`}>
                    <input type="checkbox" checked={allPicked} onChange={() => setSelected(allPicked ? [] : shown.map(({ id }) => id))} aria-label="Select all on this page" className="block size-4" />
                  </th>
                )}
                {visible.map(({ label, compare, right }) => {
                  const index = columns.findIndex((column) => column.label === label);
                  const on = compare && sort === index;
                  return (
                    <th key={label} scope="col" aria-sort={on ? (filter.down ? "descending" : "ascending") : undefined} className={`${CELL} font-semibold ${right ? "text-right" : ""}`}>
                      {compare ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSort(index);
                            change({ down: Boolean(on) && !filter.down });
                          }}
                          className="inline-flex h-11 items-center gap-1 font-semibold hover:text-ink"
                        >
                          {label}
                          <Icon name={on ? (filter.down ? "down" : "up") : "sort"} className={`size-3 ${on ? "text-primary" : ""}`} />
                        </button>
                      ) : label}
                    </th>
                  );
                })}
                {hasActions && <th scope="col" className={CELL}><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id} className="h-13.5 border-b border-line transition-colors hover:bg-thead">
                  {exportName && (
                    <td className={CELL}>
                      <input type="checkbox" checked={selected.includes(row.id)} onChange={() => setSelected(selected.includes(row.id) ? selected.filter((id) => id !== row.id) : [...selected, row.id])} aria-label={`Select ${name(row)}`} className="block size-4" />
                    </td>
                  )}
                  {visible.map(({ label, cell, right }, i) => {
                    const Cell = i ? "td" : "th";
                    return (
                      <Cell key={label} scope={i ? undefined : "row"} className={`${CELL} max-w-64 truncate py-2 tabular-nums ${i ? "" : "font-medium text-ink"} ${right ? "text-right" : ""}`}>
                        {cell(row)}
                      </Cell>
                    );
                  })}
                  {hasActions && (
                    <td className={`${CELL} text-right`}>
                      <div className="flex justify-end gap-1">
                        {action?.(row)}
                        {typeof view === "string" && <Link href={`${view}/${row.id}`} aria-label={`View ${name(row)}`} title="View" className={`${ROW_BUTTON} hover:bg-band-blue hover:text-primary-deep`}><Icon name="view" className="size-4" /></Link>}
                        {typeof view === "function" && <button type="button" onClick={() => view(row)} aria-label={`View ${name(row)}`} title="View" className={`${ROW_BUTTON} hover:bg-band-blue hover:text-primary-deep`}><Icon name="view" className="size-4" /></button>}
                        {onDelete && <button type="button" onClick={() => onDelete(row)} aria-label={`Delete ${name(row)}`} title="Delete" className={`${ROW_BUTTON} hover:bg-danger-soft hover:text-danger`}><Icon name="delete" className="size-4" /></button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={`flex flex-col items-center px-6 py-12 text-center ${toolbar ? "border-t border-line" : ""}`}>
          <span className="flex size-12 items-center justify-center rounded-media bg-band-blue text-primary"><Icon name={icon} className="size-5" /></span>
          <p className="mt-4 text-section text-ink">{rows.length ? `No ${many} found` : `No ${many} yet`}</p>
          <p className="mt-1 text-cell text-ink-meta">{rows.length ? "Try a different search or filter." : emptyHint}</p>
          {rows.length > 0 && <button type="button" onClick={() => change(NO_FILTER)} className={`${secondaryClass} mt-4`}>Clear search and filter</button>}
          {!rows.length && onAdd && <Button onClick={onAdd} className="mt-4"><Icon name="plus" className="size-4" />{addLabel ?? `Add ${one}`}</Button>}
        </div>
      )}

      {shown.length > 0 && (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-cell text-ink-meta">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p role="status">{start + 1} to {start + shown.length} of {found.length} {found.length === 1 ? one : many}</p>
          {found.length > SIZES[0] && (
            <label className="flex items-center gap-2">
              Rows per page
              <select value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(1); }} className={`${CONTROL} px-2`}>
                {SIZES.map((rows) => <option key={rows} value={rows}>{rows}</option>)}
              </select>
            </label>
          )}
          </div>
          {pages > 1 && (
            <nav aria-label="Pages" className="flex flex-wrap items-center gap-1.5">
              <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className={`${secondaryClass} disabled:opacity-45`}>Previous</button>
              {pageNumbers(current, pages).map((number, i) =>
                number ? (
                  <button key={number} type="button" onClick={() => setPage(number)} aria-label={`Page ${number}`} aria-current={number === current ? "page" : undefined} className={`h-9.5 min-w-9.5 rounded-control px-2 font-medium tabular-nums transition-colors ${number === current ? "bg-primary text-white" : "text-ink-list hover:bg-chrome"}`}>{number}</button>
                ) : (
                  <span key={`gap ${i}`} aria-hidden="true" className="px-1">…</span>
                ),
              )}
              <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className={`${secondaryClass} disabled:opacity-45`}>Next</button>
            </nav>
          )}
        </div>
      )}
    </section>
    </>
  );
}
