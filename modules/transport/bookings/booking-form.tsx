"use client";

import { useEffect, useState, type ReactNode } from "react";
import { secondaryClass } from "@/components/ui/button";
import { FormDialog, SelectField, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { rupees } from "@/lib/format";
import { rateFor } from "../brokerage/rates";
import { code, formatPhone } from "../contact";
import { today, tripRef, type Load, type Trip } from "../ledger/ledger";
import type { OrderRequest } from "../requests/request";
import { useTransport } from "../store";
import { findLorry, formatVehicle, PLATE } from "../transporters/transporter";
import { ending, MAX_LOADS } from "./booking";
import { suggest } from "./map/places";
import { RouteMap } from "./map/route-map";

/** A load as typed. `key` stays the same while others are added and removed. */
type Typed = Record<keyof Load, string> & { key: number };
const LOAD_FIELDS = ["partyId", "material", "tonnes", "from", "to", "loadAt", "unloadAt"] as const;
const EMPTY: Typed = { key: 0, partyId: "", material: "", tonnes: "", from: "", to: "", loadAt: "", unloadAt: "" };

/** Adds an order, or edits one. The lorry can be chosen now or later. A website request fills in the load. */
export function BookingForm({ trip, request, onSaved, onClose }: { trip?: Trip; request?: OrderRequest; onSaved: (message: string, id: number) => void; onClose: () => void }) {
  const { parties, transporters, rates, send } = useTransport();
  const customer = request && parties.find(({ phone, active }) => active && phone === request.phone);
  const [vehicle, setVehicle] = useState(formatVehicle(trip?.vehicle ?? "")); // as typed
  const [driver, setDriver] = useState({ name: trip?.driver ?? "", phone: trip?.driverPhone ?? "" });
  const savedBrokerage = trip?.transporterId ? String(trip.brokerage) : "";
  const [brokerage, setBrokerage] = useState(savedBrokerage);
  const [loads, setLoads] = useState<Typed[]>(() => trip?.loads.map((load, key) => ({ ...load, key, partyId: String(load.partyId), tonnes: String(load.tonnes || "") })) ?? [request ? { ...EMPTY, partyId: String(customer?.id ?? ""), material: request.material, tonnes: String(request.tonnes), from: request.from, to: request.to } : EMPTY]);
  // The map waits for a pause in typing, so it does not jump to every town on the way to a longer name
  const [mapped, setMapped] = useState(loads);
  useEffect(() => {
    const timer = setTimeout(() => setMapped(loads), 450);
    return () => clearTimeout(timer);
  }, [loads]);
  const number = plain(vehicle);
  const found = findLorry(vehicle, transporters);
  const lorry = found?.vehicle;
  // A booking stays with the transporter it was booked from
  const transporter = number && number === trip?.vehicle ? transporters.find(({ id }) => id === trip.transporterId) : found?.transporter;
  const rate = lorry && rateFor(lorry, rates);
  const weight = Math.round(loads.reduce((sum, { tonnes }) => sum + (Number(tonnes) || 0), 0) * 1000) / 1000;
  const over = lorry ? Math.round((weight - lorry.tonnes) * 1000) / 1000 : 0;
  // A new load starts on the last one's route, since most share it
  const addLoad = () => setLoads((all) => [...all, { ...all.at(-1)!, key: Math.max(...all.map(({ key }) => key)) + 1, partyId: "", material: "", tonnes: "" }]);

  /** Fills in the lorry's driver and fixed brokerage. The booking's own details come back with its own lorry. */
  function typeVehicle(typed: string) {
    const chosen = findLorry(typed, transporters)?.vehicle;
    const saved = plain(typed) === trip?.vehicle;
    setVehicle(chosen ? formatVehicle(chosen.number) : typed);
    if (plain(typed) === number) return; // only a space or a dash
    setDriver(saved ? { name: trip.driver, phone: trip.driverPhone } : { name: chosen?.driver ?? "", phone: chosen?.driverPhone ?? "" });
    setBrokerage(saved ? savedBrokerage : String((chosen && rateFor(chosen, rates)?.amount) ?? ""));
  }

  const lorries = transporters.filter(({ active }) => active).flatMap(({ name, vehicles }) => vehicles.filter(({ active }) => active).map((one) => ({ ...one, owner: name })));
  const pick = (list: { id: number; name: string; active: boolean }[], ...current: (number | undefined)[]) => list.filter(({ active, id }) => active || current.includes(id)).map(({ id, name }): [string, string] => [String(id), name]);

  async function save(values: FormValues) {
    const { id, errors } = await (trip ? send("PUT", `/trips/${trip.id}`, values) : send("POST", "/trips", { ...values, ...(request && { requestId: String(request.id) }) }));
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
        const vehicleField = field("vehicle");
        const brokerageField = field("brokerage");
        return (
          <>
            {request && <p className="rounded-media bg-band-blue px-4 py-3 text-cell text-ink sm:px-5">Asked for by <strong className="font-semibold">{request.name}</strong>, {formatPhone(request.phone)}.{!customer && " This number is not in Parties. Add them there first, or choose the party."}</p>}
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
                  <Field {...live("material")} label="Material" maxLength={60} />
                  <Field {...live("tonnes")} label="Tonnes" inputMode="decimal" maxLength={6} />
                  <Field {...live("from")} label="Pickup town" maxLength={60} list={`from-towns-${load.key}`} />
                  <Field {...live("to")} label="Drop town" maxLength={60} list={`to-towns-${load.key}`} />
                  <Field {...live("loadAt")} label="Pickup address" maxLength={200} />
                  <Field {...live("unloadAt")} label="Drop address" maxLength={200} />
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
              <Field
                {...vehicleField}
                label="Vehicle number"
                value={vehicle}
                onChange={(event) => {
                  for (const name of ["vehicle", "driver", "driverPhone", "brokerage"]) field(name).onChange();
                  typeVehicle(event.target.value);
                }}
                icon="search"
                list="lorries"
                maxLength={20}
                className="uppercase"
                hint={!number ? "Leave empty to book the lorry later." : !transporter && PLATE.test(number) ? "No transporter has this vehicle. Add it under Transporters first." : undefined}
              />
              {/* Found by the number with or without spaces, or by the transporter */}
              <datalist id="lorries">
                {lorries.map((one) => <option key={one.number} value={one.number}>{`${formatVehicle(one.number)}, ${one.owner}, ${one.tyres} tyres, ${one.tonnes} t`}</option>)}
              </datalist>
              <Field id="form-transporter" label="Transporter" value={transporter?.name ?? ""} placeholder="Filled in from the vehicle" disabled />
              {transporter && (
                <>
                  <Field {...field("driver")} label="Driver name" value={driver.name} onChange={(event) => { field("driver").onChange(); setDriver({ ...driver, name: event.target.value }); }} maxLength={60} />
                  <Field {...field("driverPhone")} label="Driver phone" type="tel" value={driver.phone} onChange={(event) => { field("driverPhone").onChange(); setDriver({ ...driver, phone: event.target.value }); }} maxLength={16} />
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

/** A vehicle number as it is saved. */
const plain = (typed: string) => code({ typed }, "typed");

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
