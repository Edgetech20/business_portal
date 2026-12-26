"use client";

import { useState } from "react";
import { DataTable, statusColumn, type Column } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, StatusField, ViewDialog, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { formatPhone } from "../contact";
import { useTransport } from "../store";
import { formatVehicle, TYRE_OPTIONS, VEHICLE_TYPES, type Driver, type Transporter, type Vehicle } from "./transporter";

const VEHICLES: Column<Vehicle>[] = [
  { label: "Vehicle number", cell: ({ number }) => formatVehicle(number), value: ({ number }) => number },
  { label: "Type", cell: ({ type }) => type, value: ({ type }) => type },
  { label: "Tyres", cell: ({ tyres }) => tyres, value: ({ tyres }) => tyres, right: true },
  { label: "Capacity", cell: ({ tonnes }) => `${tonnes} t`, value: ({ tonnes }) => tonnes, right: true },
  statusColumn,
];
const DRIVERS: Column<Driver>[] = [
  { label: "Driver", cell: ({ name }) => name, value: ({ name }) => name },
  { label: "Phone", cell: ({ phone }) => formatPhone(phone), value: ({ phone }) => phone },
  statusColumn,
];
const status = (active: boolean) => (active ? "Active" : "Inactive");

type Mode = "view" | "form" | "delete";
type Open = { kind: "vehicle"; mode: Mode; row?: Vehicle } | { kind: "driver"; mode: Mode; row?: Driver };

/** A transporter's vehicles and drivers, side by side on wide screens. */
export function Fleet({ transporter, notify }: { transporter: Transporter; notify: (message: string) => void }) {
  const { trips, send } = useTransport();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const { vehicles, drivers } = transporter;
  const path = (kind: Open["kind"], id?: number) => `/transporters/${transporter.id}/${kind}s${id ? `/${id}` : ""}`;

  async function save(kind: Open["kind"], values: FormValues, id?: number) {
    const { id: saved, errors } = await send(id ? "PUT" : "POST", path(kind, id), values);
    if (saved) notify(`${kind === "vehicle" ? formatVehicle(values.number.replace(/[\s-]/g, "").toUpperCase()) : values.name.trim()} ${id ? "updated" : "added"}`);
    return errors;
  }

  const name = open?.row && (open.kind === "vehicle" ? formatVehicle(open.row.number) : open.row.name);
  const onTrips = open?.row && trips.some(({ transporterId, vehicle, driverId }) => (open.kind === "vehicle" ? vehicle === open.row?.number : transporterId === transporter.id && driverId === open.row?.id));

  return (
    <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
      <DataTable title="Vehicles" noun={["vehicle", "vehicles"]} icon="truck" emptyHint="Add the lorries this transporter runs." rows={vehicles} columns={VEHICLES} name={({ number }) => formatVehicle(number)} onAdd={() => setOpen({ kind: "vehicle", mode: "form" })} view={(row) => setOpen({ kind: "vehicle", mode: "view", row })} onDelete={(row) => setOpen({ kind: "vehicle", mode: "delete", row })} />
      <DataTable title="Drivers" noun={["driver", "drivers"]} icon="driver" emptyHint="Add the drivers who work for this transporter." rows={drivers} columns={DRIVERS} name={({ name: driver }) => driver} onAdd={() => setOpen({ kind: "driver", mode: "form" })} view={(row) => setOpen({ kind: "driver", mode: "view", row })} onDelete={(row) => setOpen({ kind: "driver", mode: "delete", row })} />

      {open?.mode === "view" && open.kind === "vehicle" && open.row && (
        <ViewDialog title={name!} onEdit={() => setOpen({ ...open, mode: "form" })} onClose={close} facts={[["Vehicle number", name], ["Type", open.row.type], ["Tyres", open.row.tyres], ["Capacity", `${open.row.tonnes} tonnes`], ["Status", status(open.row.active)], ["Transporter", transporter.name]]} />
      )}
      {open?.mode === "view" && open.kind === "driver" && open.row && (
        <ViewDialog title={name!} onEdit={() => setOpen({ ...open, mode: "form" })} onClose={close} facts={[["Driver name", name], ["Phone", formatPhone(open.row.phone)], ["Licence number", open.row.licence], ["Status", status(open.row.active)], ["Transporter", transporter.name]]} />
      )}
      {open?.mode === "form" && open.kind === "vehicle" && (
        <FormDialog title={open.row ? "Edit vehicle" : "Add vehicle"} submitLabel={open.row ? "Save changes" : "Add vehicle"} onSubmit={(values) => save("vehicle", values, open.row?.id)} onClose={close}>
          {(field) => (
            <>
              <Field {...field("number")} label="Vehicle number" defaultValue={name} maxLength={16} autoFocus className="uppercase" />
              <SelectField name="type" label="Type" defaultValue={open.row?.type} options={VEHICLE_TYPES.map((type) => [type, type])} />
              <SelectField {...field("tyres")} label="Tyres" defaultValue={open.row && String(open.row.tyres)} options={TYRE_OPTIONS} />
              <Field {...field("tonnes")} label="Capacity in tonnes" inputMode="decimal" defaultValue={open.row?.tonnes} maxLength={6} />
              <StatusField active={open.row?.active} />
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "form" && open.kind === "driver" && (
        <FormDialog title={open.row ? "Edit driver" : "Add driver"} submitLabel={open.row ? "Save changes" : "Add driver"} onSubmit={(values) => save("driver", values, open.row?.id)} onClose={close}>
          {(field) => (
            <>
              <Field {...field("name")} label="Driver name" defaultValue={name} maxLength={60} autoFocus />
              <Field {...field("phone")} label="Phone" type="tel" defaultValue={open.row?.phone} maxLength={16} />
              <Field {...field("licence")} label="Licence number (optional)" defaultValue={open.row?.licence} maxLength={20} className="uppercase" />
              <StatusField active={open.row?.active} />
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && open.row && (
        <ConfirmDialog
          title={onTrips ? `Cannot delete this ${open.kind}` : `Delete this ${open.kind}?`}
          message={onTrips ? `${name} is on a booking, so it cannot be deleted. Open it and mark it inactive instead.` : `${name} will be removed from ${transporter.name}. This cannot be undone.`}
          confirm={
            onTrips
              ? undefined
              : {
                  label: "Delete",
                  danger: true,
                  run: async () => {
                    await send("DELETE", path(open.kind, open.row?.id));
                    notify(`${name} deleted`);
                  },
                }
          }
          onClose={close}
        />
      )}
    </div>
  );
}
