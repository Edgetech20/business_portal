import Link from "next/link";

/** Tabs kept in the address, so a refresh or a shared link opens the same one. They scroll sideways on phones. */
export function Tabs({ label, tabs, current, href }: { label: string; tabs: Record<string, string>; current: string; href: (key: string) => string }) {
  return (
    <nav aria-label={label} className="mb-4 flex gap-6 overflow-x-auto border-b border-line [scrollbar-width:none]">
      {Object.entries(tabs).map(([key, name]) => (
        <Link key={key} href={href(key)} replace scroll={false} aria-current={key === current ? "page" : undefined} className={`flex h-10 shrink-0 items-center border-b-2 text-body font-medium transition-colors focus-visible:-outline-offset-2 ${key === current ? "border-primary text-primary-deep" : "border-transparent text-ink-meta hover:text-ink"}`}>
          {name}
        </Link>
      ))}
    </nav>
  );
}
