import Link from "next/link";

export function Breadcrumb({ parent, href, current }: { parent: string; href: string; current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-cell text-ink-meta">
      <ol className="flex min-w-0 items-center gap-2">
        <li><Link href={href} className="rounded-sm whitespace-nowrap hover:text-primary-deep hover:underline">{parent}</Link></li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="truncate font-medium text-ink">{current}</li>
      </ol>
    </nav>
  );
}
