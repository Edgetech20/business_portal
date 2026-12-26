"use client";

import { useEffect, useState, type ReactNode } from "react";
import { secondaryClass } from "@/components/ui/button";
import { FormDialog, SelectField, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { rupees } from "@/lib/format";
import { rateFor } from "../brokerage/rates";
import { today, tripRef, type Load, type Trip } from "../ledger/ledger";
import { useTransport } from "../store";
import { formatVehicle } from "../transporters/transporter";
import { ending, MAX_LOADS } from "./booking";
import { suggest } from "./map/places";
import { RouteMap } from "./map/route-map";

/** A load as typed. `key` stays the same while others are added and removed. */
type Typed = Record<keyof Load, string> & { key: number };
const LOAD_FIELDS = ["partyId", "material", "tonnes", "from", "to", "loadAt", "unloadAt"] as const;
const EMPTY: Typed = { key: 0, partyId: "", material: "", tonnes: "", from: "", to: "", loadAt: "", unloadAt: "" };

/** Adds an order, or edits one. The lorry can be chosen now or later. */
export function BookingForm({ trip, onSaved, onClose }: { trip?: Trip; onSaved: (message: string, id: number) => void; onClose: () => void }) {
  const { parties, transporters, rates, send } = useTransport();
  const [transporterId, setTransporterId] = useState(trip?.transporterId ?? 0);
  const [vehicle, setVehicle] = useState(trip?.vehicle ?? "");
  const savedBrokerage = trip?.transporterId ? String(trip.brokerage) : "";
  const [brokerage, setBrokerage] = useState(savedBrokerage);
  const [loads, setLoads] = useState<Typed[]>(() => trip?.loads.map((load, key) => ({ ...load, key, partyId: String(load.partyId), tonnes: String(load.tonnes || "") })) ?? [EMPTY]);
  // The map waits for a pause in typing, so it does not jump to every town on the way to a longer name
  const [mapped, setMapped] = useState(loads);
  useEffect(() => {
    const timer = setTimeout(() => setMapped(loads), 450);
    return () => clearTimeout(timer);
  }, [loads]);
  const transporter = transporters.find(({ id }) => id === transporterId);
  const own = transporterId === trip?.transporterId;
  const lorry = transporter?.vehicles.find(({ number }) => number === vehicle);
  const rate = lorry && rateFor(lorry, rates);
  const weight = Math.round(loads.reduce((sum, { tonnes }) => sum + (Number(tonnes) || 0), 0) * 1000) / 1000;
  const over = lorry ? Math.round((weight - lorry.tonnes) * 1000) / 1000 : 0;
  // A new load starts on the last one's route, since most share it
  const addLoad = () => setLoads((all) => [...all, { ...all.at(-1)!, key: Math.max(...all.map(({ key }) => key)) + 1, partyId: "", material: "", tonnes: "" }]);

  /** Fills in the fixed brokerage for the lorry. The booking's own amount comes back with its own lorry. */
  function chooseLorry(owner: number, number: string) {
    const chosen = transporters.find(({ id }) => id === owner)?.vehicles.find((one) => one.number === number);
    const saved = owner === trip?.transporterId && number === trip?.vehicle;
    setTransporterId(owner);
    setVehicle(number);
    setBrokerage(saved ? savedBrokerage : String((chosen && rateFor(chosen, rates)?.amount) ?? ""));
  }

  // Inactive ones are left out, except where this booking already uses them
  const vehicles = (transporter?.vehicles ?? []).filter(({ active, number }) => active || (own && number === trip?.vehicle)).map(({ number, type, tyres, tonnes }): [string, string] => [number, `${formatVehicle(number)}, ${type}, ${tyres} tyres, ${tonnes} t`]);
  if (own && trip?.vehicle && !vehicles.some(([number]) => number === trip.vehicle)) vehicles.push([trip.vehicle, formatVehicle(trip.vehicle)]);
  const drivers = (transporter?.drivers ?? []).filter(({ active, id }) => active || (own && id === trip?.driverId));
  const pick = (list: { id: number; name: string; active: boolean }[], ...current: (number | undefined)[]) => list.filter(({ active, id }) => active || current.includes(id)).map(({ id, name }): [string, string] => [String(id), name]);

  async function save(values: FormValues) {
    const { id, errors } = await (trip ? send("PUT", `/trips/${trip.id}`, values) : send("POST", "/trips", values));
    if (id) onSaved(`${tripRef(id)} ${trip ? "updated" : "added"}`, id);
    return errors;
  }

  return (
    <FormDialog
      title={trip ? `Edit booking, ${tripRef(trip.id)}` : "New booking"}
      submitLabel={trip ? "Save changes" : "Save booking"}
      onSubmit={save}
      onClose={onClose}
      aside={<RouteMap routes={mapped} />}
    >
      {(field) => {
        const change = (key: number, name: keyof Load, value: string) => setLoads((all) => all.map((one) => (one.key === key ? { ...one, [name]: value } : one)));
        function removeLoad(key: number) {
          setLoads((all) => all.filter((one) => one.key !== key));
          // The loads after it move up a number, so messages would sit on the wrong one
          loads.forEach((_, i) => LOAD_FIELDS.forEach((name) => field(name + ending(i)).onChange()));
        }
        const choice = field("transporterId");
        const vehicleField = field("vehicle");
        const brokerageField = field("brokerage");
        return (
          <>
            <Group icon="expense" title="Booking" className="sm:grid-cols-2">
              <Field {...field("date")} label="Booking date" type="date" defaultValue={trip?.date ?? today()} max={today()} />
            </Group>
            {loads.map((load, i) => {
              const live = (name: keyof Load) => {
                const props = field(name + ending(i));
                return {
                  ...props,
                  value: load[name],
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                    props.onChange();
                    change(load.key, name, event.target.value);
                  },
                };
              };
              const party = field(`partyId${ending(i)}`);
              return (
                <Group
                  key={load.key}
                  icon="route"
                  title={loads.length > 1 ? `Load ${i + 1}` : "Load"}
                  className="sm:grid-cols-6 sm:*:col-span-3 sm:[&>:nth-child(-n+3)]:col-span-2"
                  action={loads.length > 1 && <button type="button" onClick={() => removeLoad(load.key)} aria-label={`Remove load ${i + 1}`} className={secondaryClass}><Icon name="close" className="size-4" />Remove</button>}
                >
                  <SelectField
                    {...party}
                    label="Party"
                    defaultValue={load.partyId}
                    onChange={(value) => {
                      party.onChange();
                      change(load.key, "partyId", value);
                    }}
                    options={[["", "Choose a party"], ...pick(parties, ...(trip?.loads ?? []).map(({ partyId }) => partyId))]}
                  />
                  <Field {...live("material")} label="Material (optional)" maxLength={60} />
                  <Field {...live("tonnes")} label="Tonnes (optional)" inputMode="decimal" maxLength={6} />
                  <Field {...live("from")} label="Pickup town" maxLength={60} list={`from-towns-${load.key}`} />
                  <Field {...live("to")} label="Drop town" maxLength={60} list={`to-towns-${load.key}`} />
                  <Field {...live("loadAt")} label="Pickup address (optional)" maxLength={200} />
                  <Field {...live("unloadAt")} label="Drop address (optional)" maxLength={200} />
                  <Towns id={`from-towns-${load.key}`} typed={load.from} />
                  <Towns id={`to-towns-${load.key}`} typed={load.to} />
                </Group>
              );
            })}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {loads.length < MAX_LOADS && <button type="button" onClick={addLoad} className={secondaryClass}><Icon name="plus" className="size-4" />Add another load</button>}
              {weight > 0 && (loads.length > 1 || over > 0) && (
                <p role="status" className={`text-cell ${over > 0 ? "font-medium text-wait" : "text-ink-meta"}`}>
                  Total weight {weight} t{over > 0 && `, ${over} t over this lorry's capacity of ${lorry!.tonnes} t`}
                </p>
              )}
            </div>
            <Group icon="truck" title="Lorry" className="sm:grid-cols-2">
              <SelectField
                {...choice}
                label="Transporter"
                defaultValue={trip?.transporterId ? String(trip.transporterId) : ""}
                onChange={(value) => {
                  choice.onChange();
                  const owner = Number(value);
                  chooseLorry(owner, owner === trip?.transporterId ? trip.vehicle : "");
                }}
                options={[["", "Book the lorry later"], ...pick(transporters, trip?.transporterId)]}
              />
              {transporter && (
                <>
                  <SelectField key={`v${transporterId}`} {...vehicleField} label="Vehicle" defaultValue={vehicle} onChange={(number) => {
                    vehicleField.onChange();
                    brokerageField.onChange();
                    chooseLorry(transporterId, number);
                  }} options={[["", "Choose a vehicle"], ...vehicles]} />
                  <SelectField key={`d${transporterId}`} {...field("driverId")} label="Driver (optional)" defaultValue={own && trip?.driverId ? String(trip.driverId) : ""} options={[["", "Not known yet"], ...drivers.map(({ id, name }): [string, string] => [String(id), name])]} />
                  <Field
                    {...brokerageField}
                    value={brokerage}
                    onChange={(event) => {
                      brokerageField.onChange();
                      setBrokerage(event.target.value);
                    }}
                    label="Brokerage from transporter in ₹"
                    inputMode="numeric"
                    maxLength={14}
                    hint={rate ? `Fixed rate is ${rupees(rate.amount)} for ${rate.tyres} tyres, up to ${rate.tonnes} t` : lorry && `No fixed rate for ${lorry.tyres} tyres, ${lorry.tonnes} t`}
                  />
                </>
              )}
            </Group>
          </>
        );
      }}
    </FormDialog>
  );
}

/** White card holding related fields. */
export const Group = ({ icon, title, className, action, children }: { icon: IconName; title: string; className: string; action?: ReactNode; children: ReactNode }) => (
  <section className="rounded-media bg-canvas p-4 shadow-card sm:p-5">
    <h3 className="mb-3 flex items-center gap-2.5 text-body font-semibold">
      <span className="flex size-8 items-center justify-center rounded-control bg-band-blue text-primary"><Icon name={icon} /></span>
      {title}
      {action && <span className="ml-auto">{action}</span>}
    </h3>
    <div className={`grid gap-x-5 gap-y-4 ${className}`}>{children}</div>
  </section>
);

/** Town names offered by the browser under a From or To field. */
const Towns = ({ id, typed }: { id: string; typed: string }) => (
  <datalist id={id}>
    {suggest(typed).map(({ value, state }) => <option key={value} value={value}>{state}</option>)}
  </datalist>
);
