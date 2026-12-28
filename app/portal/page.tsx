import type { Metadata } from "next";
import Link from "next/link";
import { BusinessYard } from "@/components/brand/business-yard";
import { DayNight } from "@/components/brand/day-night";
import { DaySky, NightSky } from "@/components/brand/road-scene";
import { Truck } from "@/components/brand/truck";
import { TopBar } from "@/components/layout/top-bar";
import { Icon } from "@/components/ui/icon";
import { isNight } from "@/lib/night";
import { requireUser } from "@/lib/session";
import { MODULES } from "@/modules";

export const metadata: Metadata = { title: "Choose a business" };

/** One street with both businesses on it. Each half of the screen is the way into its business. */
export default async function PortalPage() {
  const user = await requireUser(); // Also renders on each visit, so day or night is right from the first moment
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar current="/portal" user={user} />
      <DayNight startsNight={isNight(Date.now())} className="relative flex flex-1 flex-col overflow-hidden">
        <div className="vivid street-sky pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <NightSky />
          <DaySky />
        </div>
        <main className="relative flex flex-1 flex-col">
          <h1 className="px-4 pt-5 text-center text-base font-medium break-words text-ink-list in-[.night]:text-white/85 lg:pt-7 lg:text-lg">{user ? `Welcome, ${user.name}` : "Welcome"}</h1>
          <ul className="grid flex-1 auto-rows-fr lg:grid-cols-2">
            {MODULES.map((business) => (
              <li key={business.slug} className="flex">
                <Link
                  href={`/${business.slug}/dashboard`}
                  className="group relative flex min-w-0 flex-1 flex-col text-center outline-none"
                >
                  {/* Light falls on the half that is pointed at */}
                  <span className="absolute inset-0 bg-radial-[closest-side] from-white/55 to-white/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 in-[.night]:from-white/12" />
                  {/* Hills that start and end level, so the two halves join */}
                  <svg viewBox="0 0 720 200" preserveAspectRatio="none" className="street-ground absolute inset-x-0 bottom-14 h-2/5 max-h-80 w-full lg:bottom-22" aria-hidden="true">
                    <path d="M0 90C90 90 150 20 260 30S440 120 540 80S660 90 720 90V200H0Z" fill="#bfe3b4" />
                    <path d="M0 140C100 140 170 90 290 110S500 170 590 130S670 140 720 140V200H0Z" fill="#96cf92" />
                  </svg>
                  <span className="relative block px-5 pt-4 lg:flex lg:flex-1 lg:flex-col lg:items-center lg:justify-center lg:py-3">
                    <h2 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance text-ink in-[.night]:text-white lg:text-[2.5rem]">{business.name}</h2>
                    <span className="mt-1 block text-sm text-ink-list in-[.night]:text-white/80 lg:text-base">{business.summary}</span>
                    {/* The whole half is the link; this only looks like the button */}
                    <span className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-primary pr-4 pl-5 text-[0.9375rem] font-medium text-white shadow-[0_8px_20px_-6px_rgb(20_36_58/0.5)] transition-colors group-hover:bg-primary-deep group-focus-visible:outline-2 group-focus-visible:outline-offset-3 group-focus-visible:outline-primary-deep in-[.night]:group-focus-visible:outline-white lg:mt-5">
                      Open {business.shortName}
                      <Icon name="arrow" className="size-4.5 rotate-180 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
                    </span>
                  </span>
                  <span className="relative mx-auto mt-5 block min-h-36 w-full max-w-[44rem] flex-1 px-4 lg:mt-0 lg:h-[clamp(9rem,100dvh-25rem,20rem)] lg:flex-none">
                    <span className="absolute inset-x-4 top-0 bottom-0 lg:inset-x-8"><BusinessYard slug={business.slug} /></span>
                  </span>
                  {/* Both halves together make one road: the dashes repeat evenly across each */}
                  <span className="street-ground relative block h-14 bg-linear-to-b from-ink-list to-ink-body lg:h-22" aria-hidden="true">
                    <span className="absolute inset-x-0 -top-1 h-3 bg-[#5bb567]" />
                    <span className="absolute inset-x-0 top-2 h-1.5 bg-[#c6d5e2]" />
                    <span className="absolute inset-x-0 bottom-4 h-1 bg-[repeating-linear-gradient(90deg,#fff_0_6%,transparent_6%_12.500%)] lg:bottom-7 lg:h-1.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="street-lorry pointer-events-none absolute bottom-3 w-40 lg:bottom-5 lg:w-72" aria-hidden="true">
            <Truck className="w-full" />
          </div>
        </main>
      </DayNight>
    </div>
  );
}
