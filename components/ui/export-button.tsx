"use client";

import { useId } from "react";
import { toXlsx } from "@/lib/xlsx";
import { secondaryClass } from "./button";
import { Icon } from "./icon";

type Cells = (string | number)[][];

function saveExcel(name: string, rows: Cells) {
  const url = URL.createObjectURL(new Blob([toXlsx(rows)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  Object.assign(document.createElement("a"), { href: url, download: `${name}.xlsx` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Puts the list alone on the printed page and opens the browser's print window, which saves it as a PDF. See .print-sheet in globals.css. */
function savePdf(name: string, title: string, [headings, ...rows]: Cells) {
  document.querySelector(".print-sheet")?.remove();
  const make = (tag: string, ...inside: (Node | string)[]) => {
    const element = document.createElement(tag);
    element.append(...inside);
    return element;
  };
  const line = (tag: string, cells: Cells[number]) =>
    make("tr", ...cells.map((value, i) => {
      const cell = make(tag, typeof value === "number" ? value.toLocaleString("en-IN") : value);
      if (typeof rows[0]?.[i] === "number") cell.className = "number";
      return cell;
    }));
  const made = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
  const sheet = make("section", make("style", "@page { size: A4 landscape; margin: 10mm; }"), make("h1", title), make("p", made), make("table", make("thead", line("th", headings)), make("tbody", ...rows.map((row) => line("td", row)))));
  sheet.className = "print-sheet";
  document.body.append(sheet);
  const before = document.title;
  document.title = name; // the browser suggests it as the file name
  addEventListener("afterprint", () => { sheet.remove(); document.title = before; }, { once: true });
  print();
}

/** Asks for Excel or PDF, then saves the rows. The first row is the headings. */
export function ExportButton({ name, title, rows, label = "Export", disabled, className = "" }: { /** File name without its ending. */ name: string; /** Printed over the list in the PDF. */ title: string; rows: () => Cells; label?: string; disabled?: boolean; className?: string }) {
  const menu = useId();
  const choice = (text: string, run: () => void) => <button type="button" popoverTarget={menu} popoverTargetAction="hide" onClick={run} className="flex h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-ink-list hover:bg-chrome">{text}</button>;
  return (
    <>
      <button type="button" popoverTarget={menu} disabled={disabled} className={`${secondaryClass} disabled:opacity-45 ${className}`}><Icon name="download" className="size-4" />{label}</button>
      <div id={menu} popover="auto" className="menu-pop w-36 rounded-media border border-line bg-canvas p-2 text-cell shadow-lg">
        {choice("Excel", () => saveExcel(name, rows()))}
        {choice("PDF", () => savePdf(name, title, rows()))}
      </div>
    </>
  );
}
