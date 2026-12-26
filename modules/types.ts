import type { IconName } from "@/components/ui/icon";

export type ModuleSlug = "transport" | "trading";
export type Screen = { slug: string; name: string; detail: string; icon: IconName };

/** One business. Its sidebar, routes and portal panel are all driven by this. */
export type BusinessModule = {
  slug: ModuleSlug;
  name: string;
  shortName: "Transport" | "Trading";
  /** One short line under the name in the sidebar. */
  tagline: string;
  summary: string;
  groups: { label: string; screens: Screen[] }[];
};
