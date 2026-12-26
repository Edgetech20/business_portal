import { Panel } from "@/components/ui/panel";

const STROKES = ["stroke-primary", "stroke-navy", "stroke-chart-light"];
const DOTS = ["bg-primary", "bg-navy", "bg-chart-light"];

type Props = { title: string; note: string; format: (value: number) => string; parts: { name: string; amount: number }[] };

/** Ring showing how a total divides, for up to three parts. The total sits in the middle. */
export function SplitPanel({ title, note, format, parts }: Props) {
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  const share = (amount: number) => (total ? (amount / total) * 100 : 0);
  const start = (index: number) => parts.slice(0, index).reduce((sum, part) => sum + share(part.amount), 0);

  return (
    <Panel title={title}>
      <div className="flex flex-1 flex-col justify-between px-5 pb-2">
        <div className="relative mx-auto size-44">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" fill="none" strokeWidth={11} aria-hidden="true">
            <circle cx={50} cy={50} r={43} className="stroke-band" />
            {parts.map(({ name, amount }, i) => (
              // The 0.8 leaves a thin gap between parts
              <circle key={name} cx={50} cy={50} r={43} pathLength={100} className={STROKES[i]} strokeDasharray={`${Math.max(0, share(amount) - 0.8)} 100`} strokeDashoffset={-start(i)} />
            ))}
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-semibold tracking-tight text-ink">{format(total)}</span>
            <span className="text-xs text-ink-meta">{note}</span>
          </p>
        </div>
        <ul className="mt-4">
          {parts.map(({ name, amount }, i) => (
            <li key={name} className="flex items-center gap-2.5 border-t border-line py-2.5 text-[0.8125rem]">
              <span className={`size-2.5 shrink-0 rounded-[3px] ${DOTS[i]}`} />
              <span className="text-ink-body">{name}</span>
              <span className="ml-auto text-ink-meta tabular-nums">{Math.round(share(amount))}%</span>
              <span className="w-18 text-right font-medium text-ink tabular-nums">{format(amount)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
