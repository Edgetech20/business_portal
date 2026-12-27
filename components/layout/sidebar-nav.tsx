"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { useAccount } from "@/modules/account/store";
import type { BusinessModule } from "@/modules/types";

type Props = {
  module: BusinessModule;
  collapsed?: boolean;
  /** Shows the collapse arrow. Left out in the slide-in menu. */
  onToggle?: () => void;
  onNavigate?: () => void;
};

export function SidebarNav({ module, collapsed = false, onToggle, onNavigate }: Props) {
  const pathname = (usePathname() ?? "");
  const name = useAccount().records?.me.name ?? "";
  return (
    <div className="flex h-full flex-col" onClick={onNavigate}>
      <div className={`flex h-17 shrink-0 items-center border-b border-white/8 ${collapsed ? "justify-center gap-0.5" : "gap-1 pr-2 pl-4"}`}>
        <Link
          href="/portal"
          aria-label={`${module.name}, all businesses`}
          className="flex min-w-0 items-center gap-2.5 rounded-control text-white focus-visible:outline-white"
        >
          <span className={`flex shrink-0 items-center justify-center rounded-control bg-primary font-bold ${collapsed ? "size-8 text-xs" : "size-9 text-sm"}`}>JG</span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm leading-5 font-semibold tracking-tight">{module.name}</span>
              <span className="block truncate text-xs text-sidebar-label">{module.tagline}</span>
            </span>
          )}
        </Link>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex h-8 shrink-0 items-center justify-center rounded-control text-sidebar-label transition-colors hover:bg-sidebar-hover hover:text-white focus-visible:outline-white ${
              collapsed ? "w-6" : "ml-auto w-8"
            }`}
          >
            <Icon name="arrow" className={collapsed ? "rotate-180" : ""} />
          </button>
        )}
      </div>
      <nav aria-label={module.name} className="nav-slide relative flex-1 overflow-x-hidden overflow-y-auto px-3 pt-1 pb-6 [scrollbar-width:none]">
        {module.groups.map((group, i) => (
          <div key={group.label} className={collapsed ? (i ? "mt-2 border-t border-white/8 pt-2" : "mt-2") : "mt-4"}>
            <p className={collapsed ? "sr-only" : "px-3 pb-1.5 text-[0.6875rem] font-semibold tracking-wider text-sidebar-label uppercase"}>{group.label}</p>
            <ul className="space-y-0.5">
              {group.screens.map(({ slug, name, icon }) => {
                const href = `/${module.slug}/${slug}`;
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={slug}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`nav-row group relative flex h-9 items-center gap-3 rounded-control px-3 text-[0.8125rem] whitespace-nowrap transition-colors focus-visible:-outline-offset-2 focus-visible:outline-white ${
                        active ? "nav-active font-medium text-white" : "text-sidebar-text hover:bg-sidebar-hover hover:text-white"
                      } ${collapsed ? "justify-center" : ""}`}
                    >
                      <Icon name={icon} />
                      {/* Collapsed, the name becomes a tooltip beside the icon and stays readable to screen readers */}
                      <span className={collapsed ? "nav-tip" : ""}>{name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className={`flex h-16 shrink-0 items-center border-t border-white/8 ${collapsed ? "justify-center" : "gap-2.5 pr-3 pl-4"}`}>
        {!collapsed && (
          <>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-hover text-white"><Icon name="user" /></span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{name}</span>
          </>
        )}
        <form action="/logout" method="post">
        <button
          type="submit"
          aria-label="Log out"
          title={collapsed ? `Log out ${name}`.trim() : "Log out"}
          className="flex size-10 shrink-0 items-center justify-center rounded-control text-sidebar-text transition-colors hover:bg-sidebar-hover hover:text-white focus-visible:outline-white"
        >
          <Icon name="logout" />
        </button>
        </form>
      </div>
    </div>
  );
}
