import Link from "next/link";
import { Avatar } from "@/components/brand/avatar";
import { Icon } from "@/components/ui/icon";
import { ROLES, type User } from "@/modules/account/user";

const LINKS = [["/portal", "Businesses"], ["/portal/website", "Website"], ["/portal/logs", "System Logs"]];

/** Logo, links and account for the owner's screens outside a business. It has no background of its own: it stands on the scene or the page, and turns white in a night scene. */
export function TopBar({ current, user }: { current: string; user?: User | null }) {
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-[90rem] flex-wrap items-center gap-x-8 px-4 pt-1.5 text-ink in-[.night]:text-white in-[.night]:[&_:focus-visible]:outline-white lg:px-7.5">
      <Link href="/portal" aria-label="Joy Guru, all businesses" className="mr-auto rounded-control text-2xl leading-none font-extrabold tracking-[-0.045em] lg:text-[1.625rem]">Joy Guru</Link>
      <nav aria-label="Portal" className="flex gap-6 max-sm:order-last max-sm:w-full lg:gap-8">
        {LINKS.map(([href, name]) => (
          <Link key={href} href={href} aria-current={href === current ? "page" : undefined} className="relative flex h-11 items-center rounded-control text-[0.9375rem] font-medium whitespace-nowrap after:absolute after:bottom-1.5 after:left-0 after:h-[3px] after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-current after:transition-transform after:duration-200 hover:after:scale-x-100 aria-[current=page]:font-semibold aria-[current=page]:after:scale-x-100 aria-[current=page]:after:bg-primary in-[.night]:aria-[current=page]:after:bg-[#ffc93c] motion-reduce:after:transition-none">{name}</Link>
        ))}
      </nav>
      <button type="button" popoverTarget="account" aria-label="Account" title={user?.name} className="size-10 rounded-full bg-canvas p-0.5 shadow-[0_4px_14px_rgb(20_36_58/0.22)] transition-transform hover:scale-105 motion-reduce:transition-none"><Avatar className="size-full" /></button>
      <div id="account" popover="auto" className="inset-auto top-13 right-4 m-0 w-60 rounded-media bg-canvas p-2 text-sm text-ink-body shadow-[0_12px_32px_rgb(20_36_58/0.22)] lg:right-[max(1.875rem,calc(50vw-43.125rem))]">
        {user && (
          <div className="flex items-center gap-3 px-2 pt-2 pb-3.5">
            <Avatar className="size-12 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-ink">{user.name}</p>
              <p className="text-xs text-ink-meta">{ROLES[user.role].name}</p>
            </div>
          </div>
        )}
        <form action="/logout" method="post"><button type="submit" className="flex h-11 w-full items-center justify-center gap-2 rounded-control bg-chrome font-medium transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-primary!"><Icon name="logout" />Log out</button></form>
      </div>
    </header>
  );
}
