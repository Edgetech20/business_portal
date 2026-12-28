import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";

/** One choice in a list at the side of the screen, with its own colour. Only its icon shows between 64 and 80rem. */
export function RailButton({ name, icon, tone, note, current, faded, mark, onClick }: { name: string; icon: IconName; tone: string; note?: string; current: boolean; faded?: boolean; mark?: ReactNode; onClick: () => void }) {
  return (
    <button type="button" title={name} onClick={onClick} aria-current={current ? "true" : undefined} style={{ "--tone": tone } as React.CSSProperties} className="group relative flex h-12 shrink-0 items-center gap-3 rounded-control pr-3 pl-1.5 text-left whitespace-nowrap transition-colors hover:bg-band aria-[current]:bg-canvas aria-[current]:shadow-card lg:max-xl:pr-1.5">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-control bg-(--tone)/12 text-(--tone) transition-colors group-aria-[current]:bg-(--tone) group-aria-[current]:text-white ${faded ? "opacity-50 grayscale" : ""}`}><Icon name={icon} className="size-4.5" /></span>
      <span className="min-w-0 lg:max-xl:sr-only"><span className="block text-cell font-medium text-ink group-aria-[current]:font-semibold">{name}</span>{note && <span className="block text-helper text-ink-meta tabular-nums max-lg:hidden">{note}</span>}</span>
      {mark}
    </button>
  );
}
