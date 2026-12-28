"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { Site } from "./content";
import { MAX_SPAN, MIN_SPAN } from "./design";
import { Website } from "./website";

/** What the editor sends: the content as typed, and the part being edited. */
export type Shown = { site: Site; at: { /** Changes when another part is chosen, so the page scrolls only then. */ id: string; /** Selector of the part. */ part: string; /** Stop of the lorry's drive. */ stop?: number; /** The words being edited, to outline them. */ text?: string; last?: boolean; /** The section being made, and its chosen block. */ section?: number; block?: string } };
/** What it answers: that it is ready, what was clicked with the words from the inside out, or a block that was moved or made wider. */
export type FromPreview = { ready: true } | { clicked: string[]; section?: number; block?: string; contact?: number } | { move: string; to: number } | { resize: string; span: number };

const tell = (message: FromPreview) => parent.postMessage(message, location.origin);
const words = (element: Element) => element.textContent!.trim();
/** The visible element with exactly these words. */
function find(text: string, last?: boolean) {
  const found = [...document.querySelectorAll<HTMLElement>(".website :is(h1, h2, p, a, button, dt, dd, span)")].filter((one) => words(one) === text && one.getClientRects().length);
  return found.at(last ? -1 : 0) ?? [...document.querySelectorAll<HTMLInputElement>(".website input")].find((one) => one.placeholder === text || one.value === text);
}

export function SitePreview(start: { startsNight: boolean; site: Site; pictures: string }) {
  const [shown, setShown] = useState<Shown>();
  const site = shown?.site ?? start.site;
  const at = shown?.at;
  const seen = useRef("");
  const [drop, setDrop] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const listen = (event: MessageEvent) => event.origin === location.origin && event.source === parent && event.data?.site && setShown(event.data);
    addEventListener("message", listen);
    tell({ ready: true });
    return () => removeEventListener("message", listen);
  }, []);

  useEffect(() => {
    if (!at) return;
    const element = at.section !== undefined ? document.querySelector<HTMLElement>(at.block ? `[data-section="${at.section}"] [data-block="${at.block}"]` : at.part) : at.text ? find(at.text.trim(), at.last) : undefined;
    if (element && (at.section === undefined || at.block)) element.style.outline = "3px solid #f2a33a", element.style.outlineOffset = "6px", element.style.borderRadius = "4px";
    if (seen.current !== at.id) {
      seen.current = at.id;
      const drive = document.querySelector(".drive");
      if (at.stop !== undefined && drive) {
        const { top, height } = drive.parentElement!.getBoundingClientRect();
        scrollTo({ top: scrollY + top + ((height - drive.clientHeight) * at.stop) / 3 });
      } else if (element && !element.closest("header")) {
        const { top, bottom, height } = element.getBoundingClientRect();
        if (top < 72 || bottom > innerHeight) element.scrollIntoView({ block: height > innerHeight - 80 ? "start" : "center" });
      } else document.querySelector(at.part)?.scrollIntoView();
    }
    return () => {
      if (element) element.style.outline = element.style.outlineOffset = element.style.borderRadius = "";
    };
  }, [at, site]);

  // A click chooses what to edit. Nothing on the page itself opens or sends
  function click(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (dragged.current) return void (dragged.current = false);
    const target = event.target as Element;
    const heading = target.closest("section")?.querySelector("h2");
    const number = (name: string) => { const value = target.closest(`[data-${name}]`)?.getAttribute(`data-${name}`); return value ? Number(value) : undefined; };
    tell({ clicked: [target, target.parentElement, target.parentElement?.parentElement, heading].flatMap((one) => (one ? [words(one)] : [])), section: number("section"), block: target.closest("[data-block]")?.getAttribute("data-block") ?? undefined, contact: number("contact") });
  }

  /** Drags a block of the section being made to another place, or its edge to another width. */
  function press(event: PointerEvent) {
    const target = event.target as Element;
    const block = at?.section !== undefined && target.closest<HTMLElement>(`[data-section="${at.section}"] [data-block]`);
    dragged.current = false;
    if (!block || event.button || event.pointerType === "touch") return;
    const key = block.dataset.block!;
    const grid = block.parentElement!;
    const resizing = Boolean(target.closest("[data-resize]"));
    const [startX, startY] = [event.clientX, event.clientY];
    let to = -1;
    let span = 0;
    const move = ({ clientX, clientY }: globalThis.PointerEvent) => {
      if (!dragged.current && Math.hypot(clientX - startX, clientY - startY) < 6) return;
      dragged.current = true;
      getSelection()?.removeAllRanges();
      if (resizing) {
        span = Math.max(MIN_SPAN, Math.min(MAX_SPAN, Math.round((clientX - block.getBoundingClientRect().left) / (grid.clientWidth / MAX_SPAN))));
        block.style.setProperty("--span", String(span));
        return;
      }
      if (clientY < 110) scrollBy({ top: -14, behavior: "instant" });
      else if (clientY > innerHeight - 50) scrollBy({ top: 14, behavior: "instant" });
      block.style.opacity = "0.4";
      const all = [...grid.querySelectorAll<HTMLElement>(":scope > [data-block]")];
      const boxes = all.map((one) => one.getBoundingClientRect());
      const away = boxes.map(({ left, right, top, bottom }) => Math.hypot(Math.max(left - clientX, 0, clientX - right), Math.max(top - clientY, 0, clientY - bottom)));
      const near = away.indexOf(Math.min(...away));
      const { left, top, width, height } = boxes[near];
      const wide = width > grid.clientWidth * 0.9; // alone in its row, so above or below it
      const after = wide ? clientY > top + height / 2 : clientX > left + width / 2;
      const from = all.indexOf(block);
      to = near + (after ? 1 : 0);
      if (to > from) to--;
      setDrop(wide ? { left, top: after ? top + height + 12 : top - 16, width, height: 4 } : { left: after ? left + width + 8 : left - 12, top, width: 4, height });
    };
    const end = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      block.style.opacity = "";
      setDrop(null);
      if (span) tell({ resize: key, span });
      else if (to >= 0) tell({ move: key, to });
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }

  const handle = <span data-resize title="Drag to change the width" className="absolute top-1/2 -right-3.5 z-10 h-14 w-3 -translate-y-1/2 cursor-ew-resize! rounded-full border-2 border-canvas bg-[#f2a33a] shadow-md max-lg:hidden" />;
  return (
    <div onClickCapture={click} onPointerDownCapture={press} onDragStart={(event) => event.preventDefault()} onSubmitCapture={(event) => { event.preventDefault(); event.stopPropagation(); }} className="site-preview [&_iframe]:pointer-events-none [&_*]:cursor-pointer [&_:is(h1,h2,p,a,button,dt,dd,[data-block])]:hover:outline-2 [&_:is(h1,h2,p,a,button,dt,dd,[data-block])]:hover:outline-offset-4 [&_:is(h1,h2,p,a,button,dt,dd,[data-block])]:hover:outline-primary [&_:is(h1,h2,p,a,button,dt,dd,[data-block])]:hover:outline-dashed">
      {/* The towns are only read at the start, so new ones start it again */}
      <Website key={`${site.texts.fromTown}|${site.texts.toTown}`} startsNight={start.startsNight} site={site} pictures={start.pictures} tools={{ section: at?.section, selected: at?.block ?? "", handle }} />
      {drop && <div className="pointer-events-none fixed z-50 rounded-full bg-[#f2a33a]" style={drop} aria-hidden="true" />}
    </div>
  );
}
