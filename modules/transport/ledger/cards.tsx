import { rupees } from "@/lib/format";

/** Money figures at the top of a page, in one row on wide screens however many there are. */
export function Cards({ cards }: { cards: [label: string, amount: number, note: string][] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
      {cards.map(([label, amount, note]) => (
        <div key={label} className="min-w-0 rounded-media bg-canvas p-4 shadow-card sm:p-5">
          <dt className="text-body font-semibold text-ink-meta">{label}</dt>
          <dd className="mt-1 text-kpi tracking-tight text-ink tabular-nums max-sm:text-lg">{rupees(amount)}</dd>
          <dd className="text-helper text-ink-meta">{note}</dd>
        </div>
      ))}
    </dl>
  );
}
