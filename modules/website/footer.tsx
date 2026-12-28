import { Icon, type IconName } from "@/components/ui/icon";
import { Plate } from "@/components/brand/plate";
import { CONTACTS, contactHref, contactText, type Contact, type Texts } from "./content";

/** Marks of other companies, which the icon set does not have. */
const SOCIAL: Record<string, string> = {
  facebook: "M14 8.5h2.5V5H14c-2.5 0-4 1.6-4 4v2H7.500v3.500H10V22h3.500v-7.500h2.700l.6-3.500h-3.300V9.300c0-.5.2-.8.5-.8Z",
  instagram: "M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H8Zm4 2.800a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.400Zm0 1.900a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.600ZM16.6 6.300a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.200Z",
  youtube: "M5 5.500h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Zm5 3.300v6.400l5.5-3.200L10 8.800Z",
  linkedin: "M4.5 9H8v11H4.500V9Zm1.7-5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM10 9h3.300v1.500c.6-1 1.7-1.8 3.3-1.8 3 0 3.9 1.9 3.9 4.800V20H17v-5.800c0-1.5-.4-2.5-1.7-2.5-1.4 0-1.9 1-1.9 2.500V20H10V9Z",
};

/** Company details at the bottom of the website, in columns. */
export function Footer({ texts, contacts, links }: { texts: Texts; contacts: Contact[]; links: [href: string, name: string][] }) {
  const reach = contacts.filter(({ kind }) => CONTACTS[kind].column === "reach");
  const office = contacts.filter(({ kind }) => CONTACTS[kind].column === "office");
  const social = contacts.filter(({ kind }) => SOCIAL[kind]);
  const column = (title: string, rows: Contact[]) => rows.length > 0 && (
    <div>
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <ul className="mt-5 space-y-4">
        {rows.map((one) => {
          const href = contactHref(one);
          const label = one.label || (one.kind === "gst" ? "GSTIN" : "");
          const value = one.kind === "map" ? "See us on the map" : contactText(one);
          return (
            <li key={one.id} data-contact={one.id} className="flex gap-3">
              <Icon name={CONTACTS[one.kind].icon as IconName} className="mt-0.75 size-4.5 shrink-0 text-[#ffc93c]" />
              <span className="min-w-0">
                {label && <span className="block text-sm text-white/65">{label}</span>}
                {href ? <a href={href} {...(/^https/.test(href) && { target: "_blank", rel: "noopener noreferrer" })} className="font-medium wrap-anywhere tabular-nums underline-offset-4 hover:underline">{value}</a> : <span className="whitespace-pre-line text-white/85">{value}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
  return (
    <footer id="contact" className="scroll-mt-16 bg-sidebar text-[0.9375rem] leading-relaxed text-white">
      <div className="h-1 bg-[repeating-linear-gradient(90deg,#ffc93c_0_48px,transparent_48px_80px)]" aria-hidden="true" />
      <address className="mx-auto grid max-w-[84rem] gap-x-10 gap-y-12 px-5 py-14 not-italic sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.5fr_0.9fr_1.2fr_1.4fr] lg:px-12 lg:py-20">
        <div>
          <Plate className="text-xl" />
          <p className="mt-5 text-lg font-semibold">{texts.footerName}</p>
          <p className="mt-2 max-w-[34ch] text-white/75">{texts.footerAbout}</p>
          {social.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2.5">
              {social.map((one) => (
                <li key={one.id} data-contact={one.id}><a href={contactHref(one)} target="_blank" rel="noopener noreferrer" aria-label={CONTACTS[one.kind].name} title={CONTACTS[one.kind].name} className="flex size-11 items-center justify-center rounded-control bg-white/10 transition-colors hover:bg-white/20"><svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><path d={SOCIAL[one.kind]} fill="currentColor" fillRule="evenodd" /></svg></a></li>
              ))}
            </ul>
          )}
        </div>
        <nav aria-label={texts.footerLinks}>
          <h2 className="text-base font-semibold text-white">{texts.footerLinks}</h2>
          <ul className="mt-4 space-y-1">{links.map(([href, name]) => <li key={href}><a href={href} className="inline-flex min-h-8 items-center text-white/85 underline-offset-4 hover:text-white hover:underline">{name}</a></li>)}</ul>
        </nav>
        {column(texts.footerReach, reach)}
        {column(texts.footerOffice, office)}
      </address>
      <div className="border-t border-white/12">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-x-12 gap-y-2 px-5 py-5 text-sm text-white/65 sm:px-8 lg:px-12">
          <p>© {new Date().getFullYear()} <span>{texts.footerNote}</span></p>
          <p>Developed by <a href="https://databind.in" target="_blank" rel="noopener" className="font-medium text-white underline-offset-4 hover:underline">Databind Technologies</a></p>
          <p className="text-helper">Map data: © OpenStreetMap contributors, DataMeet, GeoNames, Natural Earth. Distances are close estimates.</p>
        </div>
      </div>
    </footer>
  );
}
