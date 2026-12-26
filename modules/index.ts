import { tradingModule } from "./trading/module";
import { transportModule } from "./transport/module";
import type { BusinessModule } from "./types";

export const MODULES = [transportModule, tradingModule];

export const findScreen = (module: BusinessModule, slug: string) =>
  module.groups.flatMap((group) => group.screens).find((screen) => screen.slug === slug);
