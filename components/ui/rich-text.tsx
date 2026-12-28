"use client";

import { useEffect, useRef, useState } from "react";
import { cleanRich } from "@/lib/rich-text";
import type { FieldProps } from "./dialog";
import { Icon, type IconName } from "./icon";

const LOOK = "[&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mt-0.5";
// ponytail: the browser's own editing commands. Old, but every browser has them. Move to an editor library if tables or images are needed
const TOOLS: [command: string, label: string, icon: IconName][] = [["bold", "Bold", "bold"], ["italic", "Italic", "italic"], ["underline", "Underline", "underline"], ["insertOrderedList", "Numbered list", "numbers"], ["insertUnorderedList", "Bullet list", "bullets"]];
const TOOL = "inline-flex h-8 items-center justify-center rounded-control text-ink-list transition-colors hover:bg-band";

/** Formatted text from a RichField. */
export const RichText = ({ html, className = "" }: { html: string; className?: string }) => <div className={`${LOOK} ${className}`} dangerouslySetInnerHTML={{ __html: cleanRich(html) }} />;

/** A text box with bold, italic, underline and lists. `standard` adds a button that fills in ready-made text. */
export function RichField({ id, name, label, defaultValue = "", error, onChange, onValue, standard }: FieldProps & { /** Gets the cleaned text on each change. */ onValue?: (html: string) => void; label: string; defaultValue?: string; standard?: { label: string; html: string } }) {
  const box = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(() => cleanRich(defaultValue));
  const first = useRef(html);
  useEffect(() => {
    box.current!.innerHTML = first.current;
  }, []);
  const read = () => {
    const clean = cleanRich(box.current!.innerHTML);
    setHtml(clean);
    onChange();
    onValue?.(clean);
  };
  return (
    <div>
      <p id={`${id}-label`} className="mb-1.5 text-cell font-medium text-ink">{label}</p>
      <div className={`overflow-hidden rounded-control border bg-canvas focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15 ${error ? "border-danger" : "border-field"}`}>
        <div role="group" aria-label="Formatting" className="flex flex-wrap items-center gap-1 border-b border-line bg-thead p-1">
          {TOOLS.map(([command, title, icon]) => (
            // Keeps the text selected while the button is pressed
            <button key={command} type="button" title={title} aria-label={title} onMouseDown={(event) => event.preventDefault()} onClick={() => { box.current!.focus(); document.execCommand(command); }} className={`${TOOL} w-8`}>
              <Icon name={icon} className="size-4" />
            </button>
          ))}
          {standard && <button type="button" onClick={() => { box.current!.innerHTML = standard.html; read(); }} className={`${TOOL} ml-auto px-2.5 text-helper font-medium`}>{standard.label}</button>}
        </div>
        <div
          ref={box}
          id={id}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-message`}
          aria-invalid={error ? true : undefined}
          contentEditable
          suppressContentEditableWarning
          onInput={read}
          onPaste={(event) => {
            // Leaves behind the fonts and colours of Word and web pages
            event.preventDefault();
            document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
          }}
          className={`max-h-72 min-h-40 overflow-y-auto px-3 py-2.5 text-cell text-ink outline-none ${LOOK}`}
        />
      </div>
      <input type="hidden" name={name} value={html} />
      <p id={`${id}-message`} aria-live="polite" className={`text-helper text-danger ${error ? "mt-1.5" : ""}`}>{error}</p>
    </div>
  );
}
