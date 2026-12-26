import { secondaryClass } from "./button";
import { Icon } from "./icon";

/** Said when records could not be loaded. `stale` when older ones are still on the page. */
export const LoadFailed = ({ stale, onRetry }: { stale: boolean; onRetry: () => void }) => (
  <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-media bg-canvas p-5 shadow-card ${stale ? "mb-4" : ""}`}>
    <p className="mr-auto text-body text-ink">{stale ? "The latest records could not be loaded, so this page may be out of date." : "The records could not be loaded."}</p>
    <button type="button" onClick={onRetry} className={secondaryClass}><Icon name="undo" className="size-4" />Try again</button>
  </div>
);

export const Loading = () => (
  <div role="status" className="animate-pulse rounded-media bg-canvas p-5 shadow-card motion-reduce:animate-none">
    <span className="sr-only">Loading</span>
    <div className="h-9.5 w-72 max-w-full rounded-control bg-band" />
    {Array.from({ length: 8 }, (_, i) => <div key={i} className="mt-4 h-9 rounded-control bg-chrome" />)}
  </div>
);
