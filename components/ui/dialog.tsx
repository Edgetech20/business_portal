"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, secondaryClass } from "./button";
import { inputClass } from "./field";
import { Icon } from "./icon";

const FAILED = "rounded-control border border-danger bg-danger-soft px-4 py-3 text-cell text-danger";
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const FOOTER = "flex flex-wrap justify-end gap-3 border-t border-line bg-thead px-5 py-3.5 sm:px-6";
const BODY = "overflow-y-auto px-5 py-5 sm:px-6";

const SIZES = { narrow: "w-[calc(100%-2rem)] max-w-md", normal: "w-[calc(100%-2rem)] max-w-2xl", wide: "w-[calc(100%-2rem)] max-w-4xl", full: "h-[95dvh] max-h-none w-[95vw] max-w-none" };

/** Pop-up window. The browser's own dialog keeps the keyboard inside it and closes on Escape. */
export function Dialog({ title, size = "normal", onClose, children }: { title: string; size?: keyof typeof SIZES; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId(); // one dialog can open over another
  useEffect(() => dialog.current?.showModal(), []);
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={heading}
      className={`rise-in m-auto overflow-hidden **:[scrollbar-width:none] rounded-media bg-canvas text-body text-ink-body shadow-xl backdrop:bg-sidebar/45 ${SIZES[size]}`}
    >
      <div className={`flex flex-col ${size === "full" ? "h-full" : "max-h-[calc(100dvh-2rem)]"}`}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 sm:px-6">
          <h2 id={heading} className="min-w-0 truncate text-section">{title}</h2>
          <button type="button" onClick={close} aria-label="Close" className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-control text-ink-meta transition-colors hover:bg-chrome hover:text-ink">
            <Icon name="close" />
          </button>
        </div>
        {children(close)}
      </div>
    </dialog>
  );
}

/** A message for each field that needs fixing, by field name. Empty when the form was saved. */
export type FormErrors = Record<string, string>;
export type FormValues = Record<string, string>;
export type FieldProps = { id: string; name: string; error?: string; onChange: () => void };

type FormProps = {
  title: string;
  submitLabel: string;
  savingLabel?: string;
  /** May throw: the message is shown and the form stays open. */
  onSubmit: (values: FormValues) => FormErrors | Promise<FormErrors>;
  onClose: () => void;
  /** Shown beside the fields, or above them on small screens. Makes the form fill the screen, and the caller lays out the fields. */
  aside?: ReactNode;
  /** Spread `field("name")` on each input to connect it to its message. */
  children: (field: (name: string) => FieldProps) => ReactNode;
};

export function FormDialog({ title, submitLabel, savingLabel = "Saving", onSubmit, onClose, aside, children }: FormProps) {
  const [errors, setErrors] = useState<FormErrors>({});
  const [failed, setFailed] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    setSaving(true);
    setFailed("");
    try {
      const found = await onSubmit(Object.fromEntries(new FormData(form)) as FormValues);
      setErrors(found);
      const messages = Object.values(found).filter(Boolean);
      if (!messages.length) return close();
      const first = [...form.querySelectorAll<HTMLElement>("[name]")].find((input) => found[input.getAttribute("name") ?? ""]);
      if (first) first.focus();
      else setFailed(messages[0]);
    } catch (error) {
      setFailed(messageOf(error));
    } finally {
      setSaving(false);
    }
  }

  const fields = children((name) => ({ id: `form-${name}`, name, error: errors[name], onChange: () => setErrors((current) => ({ ...current, [name]: "" })) }));

  return (
    <Dialog title={title} size={aside ? "full" : "normal"} onClose={onClose}>
      {(close) => (
        <form onSubmit={(event) => submit(event, close)} noValidate autoComplete="off" className="flex min-h-0 flex-1 flex-col">
          {aside ? (
            <div className="min-h-0 flex-1 overflow-y-auto bg-chrome lg:grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
              <div className="sticky top-0 z-10 h-60 border-line max-lg:border-b lg:static lg:order-last lg:h-auto lg:border-l">{aside}</div>
              <div className="space-y-4 p-4 sm:p-5 lg:overflow-y-auto">{fields}</div>
            </div>
          ) : (
            <div className={`grid gap-x-5 gap-y-4 sm:grid-cols-2 ${BODY}`}>{fields}</div>
          )}
          <div role="alert">{failed && <p className={`mx-5 mb-4 sm:mx-6 ${FAILED}`}>{failed}</p>}</div>
          <div className={`${FOOTER} items-center`}>
            <button type="button" onClick={close} className={secondaryClass}>Cancel</button>
            <Button type="submit" loading={saving} loadingLabel={savingLabel}>{submitLabel}</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** Heading over a group of fields. */
export const FormSection = ({ children }: { children: ReactNode }) => <h3 className="text-body font-semibold sm:col-span-2 not-first:mt-2 not-first:border-t not-first:border-line not-first:pt-5">{children}</h3>;

export function SelectField({ label, name, defaultValue, options, error, onChange }: { label: string; name: string; defaultValue?: string; error?: string; options: [value: string, text: string][]; onChange?: (value: string) => void }) {
  return (
    <div className="min-w-0">
      <label htmlFor={`form-${name}`} className="mb-1.5 block text-cell font-medium text-ink">{label}</label>
      <select id={`form-${name}`} name={name} defaultValue={defaultValue} onChange={(event) => onChange?.(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `form-${name}-message` : undefined} className={`${inputClass} w-full ${error ? "border-danger" : "border-field"}`}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
      <p id={`form-${name}-message`} aria-live="polite" className={`text-helper text-danger ${error ? "mt-1.5" : ""}`}>{error}</p>
    </div>
  );
}

export function StatusField({ active = true }: { active?: boolean }) {
  return <SelectField label="Status" name="active" defaultValue={active ? "yes" : "no"} options={[["yes", "Active"], ["no", "Inactive"]]} />;
}

/** Labelled values, two or more across. */
export function Facts({ facts, className = "grid-cols-2" }: { facts: [label: string, value: ReactNode][]; className?: string }) {
  return (
    <dl className={`grid gap-x-5 gap-y-4 ${className}`}>
      {facts.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-helper text-ink-meta">{label}</dt>
          <dd className="mt-0.5 text-body font-medium break-words text-ink tabular-nums">{value || "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Leave out `onEdit` for a record that cannot be changed. */
export function ViewDialog({ title, facts, onEdit, onClose }: { title: string; facts: [string, ReactNode][]; onEdit?: () => void; onClose: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      {(close) => (
        <>
          <div className={BODY}><Facts facts={facts} /></div>
          <div className={FOOTER}>
            <button type="button" onClick={close} className={secondaryClass}>Close</button>
            {onEdit && <Button onClick={onEdit}><Icon name="edit" className="size-4" />Edit</Button>}
          </div>
        </>
      )}
    </Dialog>
  );
}

type ConfirmProps = {
  title: string;
  message: string;
  /** Left out when the action is not allowed and the message says why. */
  confirm?: { label: string; danger?: boolean; /** May throw: the message is shown and nothing closes. */ run: () => void | Promise<void> };
  onClose: () => void;
};

export function ConfirmDialog({ title, message, confirm, onClose }: ConfirmProps) {
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => void | Promise<void>, close: () => void) {
    setBusy(true);
    setFailed("");
    try {
      await action();
      close();
    } catch (error) {
      setFailed(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={title} size="narrow" onClose={onClose}>
      {(close) => (
        <>
          <p className={BODY}>{message}</p>
          <div role="alert">{failed && <p className={`mx-5 mb-4 sm:mx-6 ${FAILED}`}>{failed}</p>}</div>
          <div className={FOOTER}>
            <button type="button" onClick={close} className={secondaryClass}>{confirm ? "Cancel" : "Close"}</button>
            {confirm && (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(confirm.run, close)}
                className={`${secondaryClass} disabled:opacity-45 ${confirm.danger ? "border-danger-soft! bg-danger-soft! text-danger! hover:border-danger!" : ""}`}
              >
                {confirm.label}
              </button>
            )}
          </div>
        </>
      )}
    </Dialog>
  );
}
