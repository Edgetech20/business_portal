import type { ReactNode } from "react";
import { inputClass } from "@/components/ui/field";
import { MAX_IMAGE } from "./content";

export function Toggle({ on, onToggle, label, labelledBy }: { on: boolean; onToggle: (on: boolean) => void; label?: string; labelledBy?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} aria-labelledby={labelledBy} onClick={() => onToggle(!on)} className="group relative h-6 w-10.5 shrink-0 rounded-full bg-steel-4 transition-colors aria-checked:bg-ok">
      <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-canvas shadow-sm transition-transform group-aria-checked:translate-x-4.5 motion-reduce:transition-none" />
    </button>
  );
}

export function Switch<Value extends string>({ label, value, options, onValue, tight, className = "" }: { label: string; value: Value; /** For a few longer names in one row. */ tight?: boolean; options: Record<Value, string>; onValue: (value: Value) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-control bg-band p-1 ${className}`}>
      {(Object.keys(options) as Value[]).map((key) => <button key={key} type="button" aria-pressed={key === value} onClick={() => onValue(key)} className={`h-7.5 flex-1 rounded-[5px] ${tight ? "px-1" : "px-2.5"} text-cell font-medium text-ink-meta transition-colors hover:text-ink aria-pressed:bg-canvas aria-pressed:text-ink aria-pressed:shadow-card`}>{options[key]}</button>)}
    </div>
  );
}

export const Heading = ({ children }: { children: ReactNode }) => <h2 className="text-body font-semibold text-ink">{children}</h2>;

/** An input or a box of several lines, with its length when that is limited. */
export function Box({ id, label, value, max, long, error, placeholder, onValue, onFocus }: { placeholder?: string; id: string; label: string; value: string; max: number; long?: boolean; error?: string; onValue: (value: string) => void; onFocus?: () => void }) {
  const props = { id, value, maxLength: max, placeholder, onFocus, onChange: (event: { target: { value: string } }) => onValue(event.target.value), "aria-invalid": error ? true : undefined, "aria-describedby": `${id}-message` };
  const look = `${inputClass} w-full ${error ? "border-danger" : "border-field"}`;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-cell font-medium text-ink">{label}</label>
        {max >= 20 && <span className="text-helper text-ink-meta tabular-nums" aria-hidden="true">{value.length}/{max}</span>}
      </div>
      {long ? <textarea {...props} rows={3} className={`${look} field-sizing-content h-auto! min-h-20 py-2.5`} /> : <input {...props} className={look} />}
      <p id={`${id}-message`} aria-live="polite" className={`text-helper text-danger ${error ? "mt-1.5" : ""}`}>{error}</p>
    </div>
  );
}

export const ROW_BUTTON = "inline-flex size-8 shrink-0 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-band-blue hover:text-primary-deep disabled:opacity-30";

/** Shrinks a photo until it can be saved, and gives it as text. */
export async function shrink(file: File) {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return null;
  const canvas = document.createElement("canvas");
  for (let side = 1600; side >= 400; side *= 0.75) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#ffffff"; // behind a see-through picture
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.82);
    if (data.length * 0.75 <= MAX_IMAGE) return data;
  }
  return null;
}
