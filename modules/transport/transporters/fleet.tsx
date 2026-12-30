"use client";

import { useState } from "react";
import { DataTable, statusColumn, type Column } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, FormSection, SelectField, StatusField, ViewDialog, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { formatPhone } from "../contact";
import { TwoLines } from "../ledger/ledger-page";
import { useTransport } from "../store";
import { formatVehicle, TYRE_OPTIONS, VEHICLE_TYPES, type Transporter, type Vehicle } from "./transporter";

const COLUMNS: Column<Vehicle>[] = [
  { label: "Vehicle number", cell: ({ number }) => formatVehicle(number), value: ({ number }) => number },
  { label: "Type", cell: ({ type }) => type, value: ({ type }) => type },
  { label: "Tyres", cell: ({ tyres }) => tyres, value: ({ tyres }) => tyres, right: true },
  { label: "Capacity", cell: ({ tonnes }) => `${tonnes} t`, value: ({ tonnes }) => tonnes, right: true },
  { label: "Driver", cell: ({ driver, driverPhone }) => (driver ? <TwoLines top={driver} below={formatPhone(driverPhone)} /> : "–"), value: ({ driver, driverPhone }) => [driver, driverPhone].filter(Boolean).join(", ") },
  statusColumn,
];

type Open = { mode: "view" | "form" | "delete"; row?: Vehicle };

/** A transporter's vehicles, each with its driver. */
export function Fleet({ transporter, notify }: { transporter: Transporter; notify: (message: string) => void }) {
  const { trips, send } = useTransport();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const path = `/transporters/${transporter.id}/vehicles`;
  const row = open?.row;
  const name = row && formatVehicle(row.number);
  const onTrips = row && trips.some(({ vehicle }) => vehicle === row.number);

  async function save(values: FormValues) {
    const { id, errors } = await (row ? send("PUT", `${path}/${row.id}`, values) : send("POST", path, values));
    if (id) notify(`${formatVehicle(values.number.replace(/[\s-]/g, "").toUpperCase())} ${row ? "updated" : "added"}`);
    return errors;
  }

  return (
    <div className="mt-4">
      <DataTable title="Vehicles" noun={["vehicle", "vehicles"]} icon="truck" emptyHint="Add the lorries this transporter runs, with their drivers." rows={transporter.vehicles} columns={COLUMNS} name={({ number }) => formatVehicle(number)} onAdd={() => setOpen({ mode: "form" })} view={(one) => setOpen({ mode: "view", row: one })} onDelete={(one) => setOpen({ mode: "delete", row: one })} />

      {open?.mode === "view" && row && (
        <ViewDialog
          title={name!}
          onEdit={() => setOpen({ mode: "form", row })}
          onClose={close}
          facts={[["Vehicle number", name], ["Type", row.type], ["Tyres", row.tyres], ["Capacity", `${row.tonnes} tonnes`], ["Driver name", row.driver], ["Driver phone", formatPhone(row.driverPhone)], ["Licence number", row.licence], ["Status", row.active ? "Active" : "Inactive"]]}
        />
      )}
      {open?.mode === "form" && (
        <FormDialog title={row ? "Edit vehicle" : "Add vehicle"} submitLabel={row ? "Save changes" : "Add vehicle"} onSubmit={save} onClose={close}>
          {(field) => (
            <>
              <FormSection>Vehicle</FormSection>
              <Field {...field("number")} label="Vehicle number" defaultValue={name} maxLength={16} autoFocus className="uppercase" />
              <SelectField name="type" label="Type" defaultValue={row?.type} options={VEHICLE_TYPES.map((type) => [type, type])} />
              <SelectField {...field("tyres")} label="Tyres" defaultValue={row && String(row.tyres)} options={TYRE_OPTIONS} />
              <Field {...field("tonnes")} label="Capacity in tonnes" inputMode="decimal" defaultValue={row?.tonnes} maxLength={6} />
              <StatusField active={row?.active} />
              <FormSection>Driver</FormSection>
              <Field {...field("driver")} label="Driver name" defaultValue={row?.driver} maxLength={60} />
              <Field {...field("driverPhone")} label="Driver phone" type="tel" defaultValue={row?.driverPhone} maxLength={16} />
              <Field {...field("licence")} label="Licence number" defaultValue={row?.licence} maxLength={20} className="uppercase" />
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && row && (
        <ConfirmDialog
          title={onTrips ? "Cannot delete this vehicle" : "Delete this vehicle?"}
          message={onTrips ? `${name} is on a booking, so it cannot be deleted. Open it and mark it inactive instead.` : `${name} will be removed from ${transporter.name}. This cannot be undone.`}
          confirm={
            onTrips
              ? undefined
              : {
                  label: "Delete",
                  danger: true,
                  run: async () => {
                    await send("DELETE", `${path}/${row.id}`);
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
