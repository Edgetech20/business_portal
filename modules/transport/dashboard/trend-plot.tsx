import { axisTicks } from "./ticks";

type Point = { label: string; title: string; value: number };

/** Smooth line over time. Hover shows the exact figure. Give the values as text or a table elsewhere: this is hidden from screen readers. */
export function TrendPlot({ points, format, every = 1 }: { points: Point[]; format: (value: number) => string; every?: number }) {
  const ticks = axisTicks(Math.max(...points.map((point) => point.value)));
  const last = points.length - 1;
  const x = (i: number) => ((i + 0.5) / points.length) * 100;
  const y = (value: number) => 100 - (value / ticks[0]) * 100;
  // Level control points at each end keep the curve from rising above or dipping below the real figures
  const curve = points
    .map(({ value }, i) => {
      if (!i) return `M${x(0)} ${y(value)}`;
      const middle = (x(i - 1) + x(i)) / 2;
      return `C${middle} ${y(points[i - 1].value)} ${middle} ${y(value)} ${x(i)} ${y(value)}`;
    })
    .join("");

  return (
    <div className="mt-5 flex min-h-56 flex-1 gap-3 pb-7 text-xs text-ink-meta" aria-hidden="true">
      <div className="relative w-14 text-right leading-none tabular-nums">
        {ticks.map((tick) => (
          <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>
            {format(tick)}
          </span>
        ))}
      </div>
      <div className="relative flex-1">
        {ticks.map((tick) => (
          <div key={tick} className="absolute inset-x-0 h-px bg-band" style={{ top: `${y(tick)}%` }} />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none">
          <path d={`${curve}V100H${x(0)}Z`} className="fill-primary/8" />
          <path d={curve} className="stroke-primary" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="absolute inset-0 flex">
          {points.map(({ label, title, value }, i) => (
            <div key={i} className="group relative flex-1">
              <div className="absolute inset-y-0 left-1/2 hidden w-px bg-primary/40 group-hover:block" />
              <span
                className={`absolute left-1/2 size-3 -translate-1/2 rounded-full border-2 border-canvas bg-primary ${i === last ? "" : "hidden group-hover:block"}`}
                style={{ top: `${y(value)}%` }}
              />
              <div
                className={`pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-control bg-ink-body px-3 py-2 text-white group-hover:block ${
                  i <= last / 2 ? "left-1/2 ml-3" : "right-1/2 mr-3"
                }`}
              >
                <strong className="block text-[0.8125rem] font-semibold">{format(value)}</strong>
                {title}
              </div>
              {/* Labels count back from the last point; phones show half of them */}
              {(last - i) % every === 0 && (
                <span className={`absolute top-full left-1/2 mt-2 -translate-x-1/2 whitespace-nowrap ${(last - i) % (every * 2) ? "hidden sm:block" : ""}`}>{label}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
