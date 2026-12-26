import { connection } from "next/server";
import { DayNight } from "@/components/brand/day-night";
import { Plate } from "@/components/brand/plate";
import { RoadScene } from "@/components/brand/road-scene";
import { isNight } from "@/lib/night";

/** Shell for signed-out screens: one full-page road scene, by day or night, behind the bar and the form. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await connection(); // Renders on each visit, so day or night is right from the first moment
  return (
    <DayNight startsNight={isNight(Date.now())} className="relative flex min-h-dvh flex-col overflow-hidden bg-band-blue">
      <RoadScene vivid truck="md:max-w-[34rem] lg:w-[min(46rem,calc(100vw-37rem))]" />
      <header className="relative mx-auto w-full max-w-[80rem] px-6 pt-6 lg:px-12 lg:pt-8">
        <Plate className="text-2xl lg:text-[2rem]" />
      </header>
      <main className="relative mx-auto grid w-full max-w-[80rem] flex-1 justify-items-center gap-18 px-6 pt-8 pb-52 md:pt-24 lg:pt-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:px-12 lg:pb-24">
        <div className="hidden w-full lg:block lg:pb-52">
          <p className="max-w-[17ch] text-display text-ink in-[.night]:text-white">Joy Guru Transport and Trading</p>
          <p className="mt-4 max-w-[26ch] text-xl text-ink-list in-[.night]:text-white/80">Brokerage, fleet and cement accounts in one place</p>
        </div>
        {/* One task on the page, so its controls are larger than in the tables and forms inside */}
        <div className="rise-in w-full max-w-[26rem] [&_input]:h-12 [&_input]:text-[0.9375rem] [&_label]:text-body [&_[type=submit]]:h-12 [&_[type=submit]]:text-[0.9375rem] self-start rounded-media bg-canvas p-6 shadow-[0_12px_32px_rgb(20_36_58/0.14)] sm:p-8 lg:self-center">
          {children}
        </div>
      </main>
    </DayNight>
  );
}
