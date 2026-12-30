"use client";

import { useState, type FormEvent } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import type { Errors } from "@/modules/transport/contact";

export const sendClass = "inline-flex h-13 items-center justify-center gap-2.5 rounded-control bg-[#157347] px-6 text-base font-semibold text-white transition-colors hover:bg-[#0f5c38] active:bg-[#0b472b]";

/** Sends a form of the website to the office. Its boxes have ids such as load-from, where `name` is load. */
export function useRequest(name: "load" | "lorry", check: () => { form: Record<string, string>; errors: Errors }) {
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<"typing" | "sending" | "sent">("typing");
  const [problem, setProblem] = useState("");

  function show(found: Errors) {
    setErrors(found);
    const wrong = Object.keys(found)[0];
    if (wrong) document.getElementById(`${name}-${wrong}`)?.focus();
    return Boolean(wrong);
  }
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (step !== "typing") return;
    setProblem("");
    const { form, errors: found } = check();
    if (show(found)) return;
    setStep("sending");
    const reply = await fetch(`/api/request/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) }).then((response) => response.json() as Promise<{ id?: number; errors?: Errors; message?: string }>).catch(() => null);
    setStep(reply?.id ? "sent" : "typing");
    if (!reply?.id && !show(reply?.errors ?? {})) setProblem(reply?.message ?? "This could not be sent. Check your connection and try again, or call us.");
  }
  /** Typing again after sending starts another one. */
  const onChange = () => {
    setErrors({});
    if (step === "sent") setStep("typing");
  };
  return { form: { onSubmit, onChange, noValidate: true }, errors, step, problem };
}

/** The send button, and what came of it. */
export function SendRequest({ step, problem, label, thanks, icon }: Pick<ReturnType<typeof useRequest>, "step" | "problem"> & { label: string; thanks: string; icon: IconName }) {
  return (
    <>
      <div role="status">
        {step === "sent" && <div className="mt-7 flex gap-3 rounded-control bg-ok-soft px-4 py-3.5 text-base font-medium text-ok"><Icon name="tick" className="mt-0.5 size-5 shrink-0" />{thanks}</div>}
        {problem && <div className="mt-7 rounded-control bg-danger-soft px-4 py-3.5 text-base text-danger">{problem}</div>}
      </div>
      {step !== "sent" && <button disabled={step === "sending"} className={`${sendClass} mt-7 w-full focus-visible:outline-current disabled:opacity-60`}><Icon name={icon} className="size-5" />{step === "sending" ? "Sending" : label}</button>}
    </>
  );
}
