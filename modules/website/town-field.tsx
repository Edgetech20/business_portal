"use client";

import { useRef, useState } from "react";
import { Field } from "@/components/ui/field";

type Suggest = (typed: string) => { value: string; state: string }[];
type Props = { id: string; label: string; value: string; onValue: (town: string) => void; error?: string; /** Without a frame of its own, inside a larger one. */ plain?: boolean };

/** A town, with names offered while typing. The list of towns is only downloaded once someone starts. */
export function TownField({ id, label, value, onValue, error, plain }: Props) {
  const [suggest, setSuggest] = useState<Suggest>();
  const asked = useRef(false);
  const load = () => {
    if (asked.current) return;
    asked.current = true;
    import("@/modules/transport/bookings/map/places").then((places) => setSuggest(() => places.suggest), () => (asked.current = false));
  };
  const input = { id, value, onFocus: load, onChange: (event: React.ChangeEvent<HTMLInputElement>) => onValue(event.target.value), list: `${id}-towns`, autoComplete: "off", maxLength: 60, name: id };
  return (
    <div>
      {plain ? (
        <label className="block rounded-[8px] px-3 py-1.5 transition-colors focus-within:bg-chrome hover:bg-chrome">
          <span className="block text-helper font-medium text-ink-meta">{label}</span>
          <input {...input} className="h-7 w-full bg-transparent text-base font-semibold text-ink outline-none" />
        </label>
      ) : (
        <Field {...input} label={label} error={error} className="h-12! text-base!" />
      )}
      <datalist id={`${id}-towns`}>
        {suggest?.(value).map((town) => <option key={town.value} value={town.value}>{town.state}</option>)}
      </datalist>
    </div>
  );
}
