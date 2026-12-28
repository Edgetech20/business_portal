import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { RichText } from "@/components/ui/rich-text";
import { readTable, safeLink, videoOf, type Block, type Design } from "./design";

/** Where a button goes, by the choice made on it. */
export type Places = Record<string, string>;
/** What the editor adds: the chosen block, and something to show on it. */
export type Tools = { selected: string; handle: ReactNode };

const BACKS: Record<string, string> = { white: "bg-canvas", grey: "bg-chrome", blue: "bg-primary-deep", navy: "bg-sidebar", yellow: "bg-[#ffc93c]", picture: "bg-sidebar" };
const SPACES: Record<string, string> = { small: "py-10 lg:py-14", normal: "py-16 lg:py-24", large: "py-24 lg:py-40" };
const WIDTHS: Record<string, string> = { normal: "max-w-[84rem] px-5 sm:px-8 lg:px-12", narrow: "max-w-[60rem] px-5 sm:px-8", full: "px-5" };
const ROWS: Record<string, string> = { top: "items-start", middle: "items-center", equal: "items-stretch" };
const ALIGNS = { left: "text-left", center: "text-center", right: "lg:text-right" };
const SIDES = { left: "justify-start", center: "justify-center", right: "justify-start lg:justify-end" };
const TITLES: Record<string, string> = { large: "text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05] font-bold tracking-[-0.03em]", normal: "text-[clamp(1.625rem,2.6vw,2.25rem)] leading-tight font-bold tracking-tight", small: "text-xl font-semibold" };
const SHAPES: Record<string, string> = { wide: "aspect-[3/2] object-cover", square: "aspect-square object-cover", tall: "aspect-[3/4] object-cover", whole: "" };
const BUTTONS: Record<string, string> = { blue: "bg-primary text-white hover:bg-primary-deep", yellow: "bg-[#ffc93c] text-ink hover:bg-[#ffd76b]", green: "bg-[#157347] text-white hover:bg-[#0f5c38]", outline: "border-2 border-current hover:bg-current/10" };

type Props = { id: number; design: Design; /** Address before the pictures, when they are not on this site. */ pictures: string; places: Places; tools?: Tools; /** Shows the empty places that visitors do not see. */ sketch?: boolean };

/** A section made in the editor. */
export function SectionView({ id, design: { look, blocks }, pictures, places, tools, sketch = Boolean(tools) }: Props) {
  const dark = ["blue", "navy", "picture"].includes(look.back);
  const src = (picture: string) => `${pictures}/api/site/picture/${picture}`;
  const shown = blocks.filter((block) => sketch || !isEmpty(block));
  if (!shown.length && !sketch) return null;
  return (
    <section id={`section-${id}`} data-section={id} className={`relative isolate scroll-mt-16 overflow-hidden [&_:is(h2,h3)]:text-inherit ${BACKS[look.back]} ${dark ? "text-white" : "text-ink"}`}>
      {look.back === "picture" && look.picture && (
        // eslint-disable-next-line @next/next/no-img-element
        <><img src={src(look.picture)} alt="" loading="lazy" className="absolute inset-0 -z-1 size-full object-cover" /><div className="absolute inset-0 -z-1 bg-sidebar/65" /></>
      )}
      <div className={`mx-auto ${SPACES[look.space]} ${WIDTHS[look.width]}`}>
        <div data-grid className={`grid grid-cols-12 gap-x-5 gap-y-8 lg:gap-x-8 lg:gap-y-10 ${ROWS[look.rows]}`}>
          {shown.map((block) => (
            <div key={block.key} data-block={block.key} style={{ "--span": block.span } as React.CSSProperties} className={`relative min-w-0 lg:col-span-(--span) ${block.span <= 4 && ["number", "picture"].includes(block.type) ? "col-span-6" : block.type === "card" && block.span <= 6 ? "col-span-12 sm:col-span-6" : "col-span-12"} ${ALIGNS[block.align]}`}>
              <BlockView block={block} dark={dark} src={src} places={places} sketch={sketch} />
              {tools?.selected === block.key && tools.handle}
            </div>
          ))}
          {!shown.length && <p className="col-span-12 rounded-media border-2 border-dashed border-current/30 py-16 text-center text-base opacity-70">This section is empty. Add a block to it.</p>}
        </div>
      </div>
    </section>
  );
}

const isEmpty = ({ type, fields }: Block) => (type === "picture" && !fields.picture) || (type === "video" && !videoOf(fields.video)) || (type === "text" && !fields.title && !fields.html && !fields.button) || (type === "button" && !fields.label);
const lines = (text: string) => text.split("\n").map((one) => one.trim()).filter(Boolean);

function BlockView({ block: { type, span, align, fields }, dark, src, places, sketch }: { block: Block; dark: boolean; src: (picture: string) => string; places: Places; sketch: boolean }) {
  const quiet = dark ? "text-white/80" : "text-ink-list";
  const rule = dark ? "border-white/20" : "border-steel-2";
  const title = fields.title && <h3 className="text-2xl leading-tight font-bold tracking-tight text-balance lg:text-[2rem]">{fields.title}</h3>;
  const action = (label: string, look: string) => {
    const href = fields.goes === "link" ? safeLink(fields.link) : places[fields.goes];
    const away = fields.goes === "link" || fields.goes === "whatsapp";
    return <a href={href || undefined} {...(away && { target: "_blank", rel: "noopener noreferrer" })} className={`inline-flex min-h-12 items-center justify-center gap-2.5 rounded-control px-6 py-2.5 text-base font-semibold transition-colors ${BUTTONS[look]}`}>{fields.goes === "whatsapp" && <Icon name="message" className="size-5" />}{fields.goes === "call" && <Icon name="phone" className="size-5" />}{label}</a>;
  };
  const image = (shape: string, alt: string) =>
    fields.picture ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src(fields.picture)} alt={alt} loading="lazy" draggable={false} className={`w-full rounded-media ${SHAPES[shape]}`} />
    ) : (
      <div className={`flex w-full items-center justify-center rounded-media border-2 border-dashed ${dark ? "border-white/30 bg-white/8 text-white/60" : "border-steel-3 bg-steel-1 text-steel-4"} ${SHAPES[shape] || SHAPES.wide}`}><Icon name="picture" className="size-10" /></div>
    );

  switch (type) {
    case "heading":
      return (
        <>
          <h2 className={`max-w-[24ch] text-balance ${TITLES[fields.size]} ${align === "center" ? "mx-auto" : align === "right" ? "lg:ml-auto" : ""}`}>{fields.text}</h2>
          {fields.under && <p className={`mt-4 max-w-[60ch] text-base leading-relaxed whitespace-pre-line lg:text-lg ${quiet} ${align === "center" ? "mx-auto" : align === "right" ? "lg:ml-auto" : ""}`}>{fields.under}</p>}
        </>
      );
    case "text":
      return (
        <>
          {title}
          <RichText html={fields.html} className={`space-y-3 leading-relaxed ${fields.size === "large" ? "text-lg lg:text-xl" : "text-base"} ${quiet} ${fields.title ? "mt-4" : ""} ${align === "left" ? "" : "[&_:is(ol,ul)]:inline-block [&_:is(ol,ul)]:text-left"}`} />
          {fields.button && <p className="mt-6">{action(fields.button, dark ? "yellow" : "blue")}</p>}
        </>
      );
    case "picture":
      return <figure>{image(fields.shape, fields.alt)}{fields.caption && <figcaption className={`mt-2.5 text-sm ${quiet}`}>{fields.caption}</figcaption>}</figure>;
    case "card": {
      const box = { white: `border p-6 lg:p-7 ${dark ? "border-transparent bg-canvas text-ink" : "border-line bg-canvas text-ink"}`, soft: `p-6 lg:p-7 ${dark ? "bg-white/10" : "bg-band-blue"}`, plain: "", accent: `border-t-4 pt-5 ${dark ? "border-[#ffc93c]" : "border-primary"}` }[fields.look];
      const light = !dark || fields.look === "white";
      return (
        <article className={`h-full rounded-media ${fields.look === "accent" ? "rounded-none" : ""} ${box}`}>
          {fields.picture ? <div className="mb-5">{image("wide", "")}</div> : fields.icon !== "none" && (
            <span className={`mb-4 inline-flex size-12 items-center justify-center rounded-control text-xl font-bold ${light ? "bg-primary text-white" : "bg-[#ffc93c] text-ink"}`}>{/^\d$/.test(fields.icon) ? fields.icon : <Icon name={fields.icon as IconName} className="size-6" />}</span>
          )}
          <h3 className="text-xl font-semibold text-balance">{fields.title}</h3>
          {fields.text && <p className={`mt-2 text-base leading-relaxed whitespace-pre-line ${light ? "text-ink-list" : "text-white/80"}`}>{fields.text}</p>}
        </article>
      );
    }
    case "number":
      return <><p className={`text-[clamp(2.25rem,4.4vw,3.75rem)] leading-none font-bold tracking-tight tabular-nums ${dark ? "text-[#ffc93c]" : ""}`}>{fields.value}</p><p className={`mt-2.5 text-base ${quiet}`}>{fields.label}</p></>;
    case "list": {
      const Tag = fields.look === "numbers" ? "ol" : "ul";
      return (
        <>
          {title}
          <Tag className={`space-y-3 text-left text-base leading-relaxed ${fields.title ? "mt-5" : ""} ${fields.columns === "2" ? "gap-x-8 sm:columns-2" : ""}`}>
            {lines(fields.items).map((item, i) => (
              <li key={i} className="flex break-inside-avoid gap-3">
                <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${fields.look === "dots" ? "" : dark ? "bg-[#ffc93c] text-ink" : "bg-primary text-white"}`}>{fields.look === "ticks" ? <Icon name="tick" className="size-4" /> : fields.look === "numbers" ? i + 1 : <span className="size-2 rounded-full bg-current" />}</span>
                <span className={quiet}>{item}</span>
              </li>
            ))}
          </Tag>
        </>
      );
    }
    case "quote":
      return (
        <figure className={`flex h-full flex-col rounded-media p-6 lg:p-7 ${dark ? "bg-white/10" : "border border-line bg-canvas"}`}>
          <Icon name="quote" className={`size-8 ${align === "center" ? "mx-auto" : ""} ${dark ? "text-[#ffc93c]" : "text-primary"}`} />
          <blockquote className="mt-4 mb-6 text-lg leading-relaxed whitespace-pre-line">{fields.text}</blockquote>
          <figcaption className={`mt-auto border-t pt-4 ${rule}`}><span className="block font-semibold">{fields.name}</span><span className={`block text-sm ${dark ? "text-white/75" : "text-ink-meta"}`}>{fields.role}</span></figcaption>
        </figure>
      );
    case "table": {
      const [first, ...rows] = readTable(fields.rows);
      return (
        <>
          {title}
          <div className={`overflow-x-auto rounded-media border ${rule} ${fields.title ? "mt-5" : ""}`}>
            <table className="w-full text-left text-base">
              <thead className={dark ? "bg-white/10" : "bg-sidebar text-white"}><tr>{first.map((cell, i) => <th key={i} scope="col" className="px-5 py-3.5 font-semibold">{cell}</th>)}</tr></thead>
              <tbody>{rows.map((row, i) => <tr key={i} className={`border-t ${rule} ${dark ? "" : "bg-canvas text-ink"}`}>{row.map((cell, j) => <td key={j} className="px-5 py-3.5 tabular-nums">{cell}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      );
    }
    case "button":
      return action(fields.label, fields.look);
    case "video": {
      const video = videoOf(fields.video);
      return (
        <figure>
          {video ? <iframe src={`https://www.youtube-nocookie.com/embed/${video}`} title={fields.caption || "Video"} loading="lazy" allowFullScreen className={`aspect-video w-full rounded-media ${sketch ? "pointer-events-none" : ""}`} /> : <div className={`flex aspect-video w-full items-center justify-center rounded-media ${dark ? "bg-white/10" : "bg-steel-1 text-steel-4"}`}><Icon name="video" className="size-14" /></div>}
          {fields.caption && <figcaption className={`mt-2.5 text-sm ${quiet}`}>{fields.caption}</figcaption>}
        </figure>
      );
    }
    case "space":
      return <div className={`flex items-center ${SIDES[align]} ${{ small: "h-4", normal: "h-12", large: "h-28" }[fields.size]}`}>{fields.look === "line" ? <hr className={`w-full ${rule}`} /> : sketch && span > 0 && <span className="h-full w-full rounded-control border border-dashed border-current/25" />}</div>;
  }
}
