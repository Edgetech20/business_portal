import type { ModuleSlug } from "@/modules/types";
import { CementScene } from "./cement-scene";
import { Barrier, CementWorks, Distance, NightSky, Strip } from "./road-scene";
import { Truck } from "./truck";

const STRIP = "origin-bottom-left scale-[0.35] bottom-5";

/** For the dashboard banner: the lorry on the road for Transport, the cement yard for Trading. The scenery is pale because the figures sit on top of it. */
export function BannerScene({ slug }: { slug: ModuleSlug }) {
  if (slug === "trading") return <CementScene />;
  return (
    <div className="scene-idle absolute inset-0 bg-linear-to-b from-steel-1 to-band-blue" aria-hidden="true">
      <NightSky />
      <Strip id="distance" className={`scene-distance opacity-70 ${STRIP}`}>
        <Distance />
      </Strip>
      <Strip id="works" className={`scene-works opacity-30 ${STRIP}`}>
        <CementWorks />
      </Strip>
      <Strip id="barrier" className={`scene-barrier ${STRIP}`}>
        <Barrier />
      </Strip>
      <div className="absolute inset-x-0 bottom-0 h-5 border-t-2 border-ink-meta bg-linear-to-b from-ink-list to-ink-body">
        <div className="scene-road absolute bottom-1 left-0 h-0.5 w-[calc(100%+192px)] bg-[repeating-linear-gradient(90deg,var(--color-canvas)_0_80px,transparent_80px_192px)]" />
      </div>
      <Truck className="panel-truck absolute right-8 bottom-1 w-56 in-[.night]:right-14 sm:right-14 sm:w-68 min-[90rem]:w-76" />
    </div>
  );
}
