"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { ACCOUNT_SCREENS, accountScreens } from "@/modules/account/screens";
import { useAccount } from "@/modules/account/store";
import { isOwner, ROLES } from "@/modules/account/user";
import type { BusinessModule } from "@/modules/types";
import { SidebarNav } from "./sidebar-nav";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";

const MENU_ID = "module-menu";
const ICON_BUTTON = "flex size-10 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-chrome hover:text-ink";
const POPOVER = "inset-auto top-16 right-4 m-0 w-64 rounded-media border border-line bg-canvas p-2 text-sm text-ink-body shadow-lg lg:right-7.5";
const MENU_ITEM = "flex h-10 items-center gap-3 rounded-control px-3 hover:bg-chrome";

type Props = { module: BusinessModule; initiallyCollapsed: boolean; date: string; children: React.ReactNode };

/** Full-height sidebar with the top bar beside it. Below lg the sidebar becomes a slide-in menu. */
export function ModuleFrame({ module, initiallyCollapsed, date, children }: Props) {
  const router = useRouter();
  const slug = (usePathname() ?? "").split("/")[2];
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const me = useAccount().records?.me;
  const mine = accountScreens(me);
  const pages = module.groups.flatMap((group) => group.screens);
  const screens = [...pages, ...mine];
  const current = [...pages, ...ACCOUNT_SCREENS].find((screen) => screen.slug === slug);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const words = String(new FormData(form).get("page")).trim().toLowerCase();
    const found = words && screens.find(({ name }) => name.toLowerCase().includes(words));
    if (!found) return;
    router.push(`/${module.slug}/${found.slug}`);
    form.reset();
  }

  return (
    <div className="flex">
      <aside
        className={`sticky top-0 z-30 hidden h-dvh print:hidden! shrink-0 bg-sidebar transition-[width] duration-[180ms] motion-reduce:transition-none lg:block ${
          collapsed ? "w-19" : "w-63"
        }`}
      >
        <SidebarNav module={module} collapsed={collapsed} onToggle={toggle} />
      </aside>
      <div id={MENU_ID} popover="auto" className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-sidebar backdrop:bg-ink/50 lg:hidden">
        <SidebarNav module={module} onNavigate={() => document.getElementById(MENU_ID)?.hidePopover()} />
      </div>

      <div className="min-w-0 flex-1">
        <header className="print:hidden sticky top-0 z-20 flex h-17 items-center gap-1 border-b border-line bg-canvas px-4 lg:px-7.5">
          <button type="button" popoverTarget={MENU_ID} aria-label="Open menu" className={`${ICON_BUTTON} -ml-2 shrink-0 lg:hidden`}>
            <Icon name="menu" className="size-5" />
          </button>
          <div className="mr-auto min-w-0">
            {current && (
              <>
                <h1 className="truncate text-page tracking-tight max-sm:text-xl">{current.name}</h1>
                <p className="truncate text-helper text-ink-meta">{current.detail}</p>
              </>
            )}
          </div>
          <form onSubmit={search} role="search" className="relative ml-4 hidden w-56 shrink-0 md:block xl:w-72">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-meta" />
            <input
              type="search"
              name="page"
              list="pages"
              aria-label="Search pages"
              placeholder="Search pages"
              autoComplete="off"
              className="h-10 w-full rounded-control border border-field bg-chrome pr-3 pl-10 text-[0.8125rem] text-ink outline-none placeholder:text-ink-meta focus:border-primary focus:bg-canvas focus:ring-3 focus:ring-primary/15"
            />
            <datalist id="pages">
              {screens.map(({ slug, name }) => <option key={slug} value={name} />)}
            </datalist>
          </form>
          <p className="mx-3 hidden text-[0.8125rem] whitespace-nowrap text-ink-meta xl:block">{date}</p>
          <button type="button" popoverTarget="notices" aria-label="Notifications" className={`${ICON_BUTTON} shrink-0`}>
            <Icon name="bell" className="size-5" />
          </button>
          <button type="button" popoverTarget="account" aria-label="Account" className="ml-1 flex shrink-0 size-10 items-center justify-center rounded-full">
            <span className="flex size-9 items-center justify-center rounded-full bg-band-blue text-primary-deep">
              <Icon name="user" />
            </span>
          </button>
          <div id="notices" popover="auto" className={POPOVER}>
            <p className="px-3 py-4 text-center text-ink-meta">No notifications yet</p>
          </div>
          <div id="account" popover="auto" className={POPOVER} onClick={(event) => event.currentTarget.hidePopover()}>
            {me && (
              <div className="mb-2 border-b border-line px-3 pt-1.5 pb-3">
                <p className="truncate font-semibold text-ink">{me.name}</p>
                <p className="truncate text-xs text-ink-meta">{ROLES[me.role].name}</p>
              </div>
            )}
            {mine.map(({ slug: page, name, icon }) => <Link key={page} href={`/${module.slug}/${page}`} className={MENU_ITEM}><Icon name={icon} />{name}</Link>)}
            {isOwner(me) && <Link href="/portal" className={MENU_ITEM}><Icon name="building" />All businesses</Link>}
            {isOwner(me) && <Link href="/portal/website" className={MENU_ITEM}><Icon name="globe" />Website</Link>}
            {isOwner(me) && <Link href="/portal/logs" className={MENU_ITEM}><Icon name="history" />System Logs</Link>}
            <form action="/logout" method="post"><button type="submit" className={`${MENU_ITEM} w-full`}><Icon name="logout" />Log out</button></form>
          </div>
        </header>
        <main className="min-h-[calc(100dvh-68px)] bg-chrome px-4 py-5 print:bg-canvas print:p-0 lg:px-7.5 lg:py-6.5">
          <div className="mx-auto max-w-[90rem]">{children}</div>
        </main>
      </div>
    </div>
  );
}
