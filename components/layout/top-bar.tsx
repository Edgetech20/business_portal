import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ROLES, type User } from "@/modules/account/user";

const LINKS = [["/portal", "Businesses"], ["/portal/website", "Website"], ["/portal/logs", "System Logs"]];

/** Full-width bar for the owner's screens outside a business. Same height and logo as inside one. */
export function TopBar({ current, user }: { current: string; user?: User | null }) {
  return (
    <header className="sticky top-0 z-20 flex h-17 items-center gap-3 border-b border-line bg-canvas px-4 lg:px-7.5">
      <Link href="/portal" className="flex shrink-0 items-center gap-2.5 rounded-control">
        <span className="flex size-9 items-center justify-center rounded-control bg-primary text-sm font-bold text-canvas" aria-hidden="true">JG</span>
        <span className="max-sm:sr-only">
          <span className="block text-sm leading-5 font-semibold tracking-tight text-ink">Joy Guru</span>
          <span className="block text-xs text-ink-meta">Business Management</span>
        </span>
      </Link>
      <nav aria-label="Portal" className="ml-auto flex h-full min-w-0 gap-4 overflow-x-auto [scrollbar-width:none] sm:gap-6">
        {LINKS.map(([href, name]) => (
          <Link key={href} href={href} aria-current={href === current ? "page" : undefined} className={`flex items-center border-b-2 text-cell font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2 ${href === current ? "border-primary text-primary-deep" : "border-transparent text-ink-meta hover:text-ink"}`}>{name}</Link>
        ))}
      </nav>
      <div className="flex items-center gap-2 sm:ml-3 sm:gap-3 sm:border-l sm:border-line sm:pl-5">
        {user && (
          <div className="flex items-center gap-2.5 max-md:hidden">
            <span className="flex size-9 items-center justify-center rounded-full bg-band-blue text-primary-deep"><Icon name="user" /></span>
            <span className="max-w-40">
              <span className="block truncate text-cell font-semibold text-ink">{user.name}</span>
              <span className="block text-helper text-ink-meta">{ROLES[user.role].name}</span>
            </span>
          </div>
        )}
        <form action="/logout" method="post">
          <button type="submit" aria-label="Log out" title="Log out" className="flex size-10 items-center justify-center rounded-full text-ink-meta transition-colors hover:bg-danger-soft hover:text-danger"><Icon name="logout" /></button>
        </form>
      </div>
    </header>
  );
}
