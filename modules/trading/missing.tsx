import Link from "next/link";
import { secondaryClass } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";

/** Shown for an address whose record does not exist. */
export function Missing({ what, href, all, icon }: { what: string; href: string; all: string; icon: IconName }) {
  return (
    <div className="flex flex-col items-center rounded-media bg-canvas px-6 py-16 text-center shadow-card">
      <span className="flex size-12 items-center justify-center rounded-media bg-band-blue text-primary"><Icon name={icon} className="size-5" /></span>
      <p className="mt-4 text-section text-ink">This {what} was not found</p>
      <p className="mt-1 text-cell text-ink-meta">It may have been deleted.</p>
      <Link href={href} className={`${secondaryClass} mt-4`}>All {all.toLowerCase()}</Link>
    </div>
  );
}
