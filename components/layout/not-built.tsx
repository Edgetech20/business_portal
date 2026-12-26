import { Icon } from "@/components/ui/icon";
import type { Screen } from "@/modules/types";

/** Stand-in for a screen that has a place in the menu but is not built yet. */
export function NotBuilt({ screen }: { screen: Screen }) {
  return (
    <div className="flex flex-col items-center rounded-media bg-canvas px-6 py-20 text-center shadow-card">
      <span className="flex size-12 items-center justify-center rounded-media bg-band-blue text-primary">
        <Icon name={screen.icon} className="size-6" />
      </span>
      <p className="mt-4 text-section text-ink">This screen is not built yet</p>
    </div>
  );
}
