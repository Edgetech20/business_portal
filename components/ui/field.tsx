import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./icon";

/** Shared with selects. The border colour is left to the caller. */
export const inputClass = "h-10.5 rounded-control border bg-canvas px-3 text-cell text-ink outline-none transition-colors duration-150 focus:border-primary focus:ring-3 focus:ring-primary/15";

/** A box for several lines, laid out like Field. */
export function TextArea({ id, label, error, ...props }: ComponentProps<"textarea"> & { id: string; label: string; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-cell font-medium text-ink">{label}</label>
      <textarea {...props} id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-message` : undefined} className={`${inputClass} h-auto! w-full py-2.5 ${error ? "border-danger" : "border-field"}`} />
      <p id={`${id}-message`} aria-live="polite" className="text-helper text-danger">{error}</p>
    </div>
  );
}

type Props = ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  /** Shown inside the left edge of the input. */
  icon?: IconName;
  /** Control shown inside the right edge of the input. */
  trailing?: ReactNode;
};

export function Field({ id, label, error, hint, icon, trailing, className = "", ...props }: Props) {
  const message = error || hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-cell font-medium text-ink">
        {label}
      </label>
      <div className="group relative">
        {icon && <Icon name={icon} className="pointer-events-none absolute top-1/2 left-3.5 z-1 size-4.5 -translate-y-1/2 text-ink-meta transition-colors group-focus-within:text-primary" />}
        <input
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? `${id}-message` : undefined}
          className={`${inputClass} w-full disabled:bg-chrome disabled:text-ink-meta ${
            error ? "border-danger" : "border-field"
          } ${icon ? "pl-11" : ""} ${trailing ? "pr-20" : ""} ${className}`}
        />
        {trailing && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
      </div>
      <p
        id={`${id}-message`}
        aria-live="polite"
        className={`text-helper ${message ? "mt-1.5" : ""} ${error ? "text-danger" : "text-ink-meta"}`}
      >
        {message}
      </p>
    </div>
  );
}
