import { percentChange } from "@/modules/transport/overview";
import type { ModuleSlug } from "@/modules/types";
import { BannerScene } from "./banner-scene";
import { DayNight } from "./day-night";

/** This month's figure beside last month's. `rise` says whether going up is good news. Left out where it could be either. */
export type Figure = { label: string; now: number; before: number; rise?: "good" | "bad"; format: (amount: number) => string };

/** Six figures over the scene of a business, at the top of a dashboard. */
export function FigureBanner({ slug, startsNight, figures }: { slug: ModuleSlug; startsNight: boolean; figures: Figure[] }) {
  return (
    // The bottom padding is the ground, tall enough that the artwork stays below the figures
    <DayNight startsNight={startsNight} className="relative overflow-hidden rounded-media pb-21 sm:pb-27 md:pb-23 min-[84rem]:pb-16">
      <BannerScene slug={slug} />
      <dl className="relative grid grid-cols-2 md:w-fit md:grid-cols-[repeat(3,auto)]">
        {figures.map(({ label, now, before, rise, format }) => {
          const change = percentChange(now, before);
          const same = now === before;
          const tone = !rise || same ? "text-ink-list" : now > before === (rise === "good") ? "text-ok" : "text-danger";
          return (
            <div key={label} className="border-steel-3/70 px-4 py-2.5 nth-[-n+2]:pt-5 md:nth-[-n+3]:pt-5 even:border-l nth-[-n+4]:border-b sm:px-6 xl:px-10 min-[90rem]:px-12 2xl:px-14 min-[105rem]:px-20 md:border-r md:even:border-l-0 md:nth-[n+4]:border-b-0">
              <dt className="text-sm leading-4 font-medium text-ink-list">
                {label}
              </dt>
              <dd className="text-xl leading-6 font-[650] tracking-tight text-ink tabular-nums sm:text-[1.5625rem]">{format(now)}</dd>
              <dd className="text-[0.8125rem] leading-4 text-ink-list">
                {change ? <><span className={`font-semibold ${tone}`}>{change}</span> from last month</> : "None last month"}
              </dd>
            </div>
          );
        })}
      </dl>
    </DayNight>
  );
}
