"use client";

import { useEffect, useRef, useState } from "react";
import { MiniLorry } from "@/components/brand/mini-lorry";
import { Plate } from "@/components/brand/plate";
import { Icon } from "@/components/ui/icon";

export type NavLink = { href: string; name: string; /** A section the owner made. Only on wide screens and in the phone menu. */ extra?: boolean };

/** The website's menu. It stands on the scene at the top, and turns solid below it. */
export function SiteNav({ links, action }: { links: NavLink[]; action: NavLink }) {
  const [over, setOver] = useState(true); // over the scene
  const [here, setHere] = useState(""); // the part being read
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const parts = links.map(({ href }) => href).join();

  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      setOver((document.querySelector(".drive")?.parentElement?.getBoundingClientRect().bottom ?? 0) > 64);
      const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      const read = parts.split(",").flatMap((href) => { const top = document.querySelector(href)?.getBoundingClientRect().top; return top !== undefined && (atEnd || top < innerHeight * 0.4) ? [{ href, top }] : []; });
      setHere(read.sort((a, b) => b.top - a.top)[0]?.href ?? "");
    };
    const wake = () => void (frame ||= requestAnimationFrame(look));
    look();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
      cancelAnimationFrame(frame);
    };
  }, [parts]);

  const solid = !over || open;
  return (
    <header data-solid={solid} className="group/nav sticky top-0 z-20 text-ink transition-[background-color,box-shadow,color] duration-300 data-[solid=true]:bg-canvas data-[solid=true]:shadow-[0_1px_0_var(--color-line),0_8px_24px_rgb(20_36_58/0.08)] motion-reduce:transition-none [.website:has(.drive.night)_&]:data-[solid=false]:text-white [.website:has(.drive.night)_&]:data-[solid=false]:[&_:focus-visible]:outline-white">
      <div className="mx-auto flex h-16 max-w-[84rem] items-center gap-2 px-4 sm:px-8 lg:px-12">
        <a href="#top" className="flex items-center gap-3 rounded-control" aria-label="Joy Guru Transport, top of the page"><Plate className="text-lg" /><span className="font-semibold max-[24rem]:hidden">Transport</span></a>
        <nav aria-label="Website" className="ml-auto flex items-center gap-1 text-[0.9375rem] font-medium whitespace-nowrap">
          {links.map(({ href, name, extra }) => (
            <a key={href} href={href} aria-current={href === here ? "true" : undefined} className={`relative flex h-11 items-center rounded-control px-3 after:absolute after:inset-x-3 after:bottom-1.5 after:h-[3px] after:origin-left after:scale-x-0 after:rounded-full after:bg-[#ffc93c] after:transition-transform after:duration-200 hover:after:scale-x-100 aria-[current]:font-semibold aria-[current]:after:scale-x-100 motion-reduce:after:transition-none ${extra ? "max-xl:hidden" : "max-md:hidden"}`}><span className="max-w-40 truncate">{name}</span></a>
          ))}
          <a href={action.href} className="ml-2 flex h-11 items-center rounded-control bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-deep active:bg-navy sm:px-5">{action.name}</a>
          <button type="button" popoverTarget="site-menu" aria-label="Menu" aria-expanded={open} className="-mr-2 ml-0.5 flex size-11 items-center justify-center rounded-control md:hidden"><Icon name={open ? "close" : "menu"} className="size-6" /></button>
        </nav>
      </div>
      {/* How far down the page the reader is */}
      <div className="site-progress pointer-events-none absolute inset-x-0 bottom-0 h-0.5 opacity-0 transition-opacity group-data-[solid=true]/nav:opacity-100" aria-hidden="true">
        <div className="site-progress-line h-full origin-left bg-primary" />
        <MiniLorry className="site-progress-lorry absolute bottom-0 left-0 w-6" />
      </div>
      <div ref={menu} id="site-menu" popover="auto" onToggle={(event) => setOpen(event.newState === "open")} className="fixed inset-x-0 top-16 bottom-auto m-0 max-h-[calc(100dvh-4rem)] w-full max-w-none overflow-y-auto bg-canvas px-4 pt-2 pb-5 text-ink shadow-[0_24px_40px_rgb(20_36_58/0.25)] backdrop:mt-16 backdrop:bg-sidebar/50 md:hidden">
        <nav aria-label="Menu">
          <ul>
            {links.map(({ href, name }) => (
              <li key={href} className="border-b border-line"><a href={href} aria-current={href === here ? "true" : undefined} onClick={() => menu.current?.hidePopover()} className="flex min-h-14 items-center justify-between gap-4 py-2 text-lg font-semibold aria-[current]:text-primary-deep">{name}<Icon name="arrow" className="size-5 rotate-180 text-ink-meta" /></a></li>
            ))}
          </ul>
        </nav>
        <a href={action.href} onClick={() => menu.current?.hidePopover()} className="mt-5 flex h-13 items-center justify-center rounded-control bg-primary text-base font-semibold text-white active:bg-navy">{action.name}</a>
      </div>
    </header>
  );
}
