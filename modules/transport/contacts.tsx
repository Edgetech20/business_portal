"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { buttonClass, secondaryClass } from "@/components/ui/button";
import { ActiveBadge, DataTable, statusColumn, statusFilter, type Column } from "@/components/ui/data-table";
import { ConfirmDialog, Facts, type FormValues } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { formatPhone, type Contact, type Side } from "./contact";
import { ContactForm } from "./contact-form";
import { account, tripsOf, whyKeepParty, whyKeepTransporter } from "./ledger/ledger";
import { useTransport } from "./store";
import { Fleet } from "./transporters/fleet";
import type { Transporter } from "./transporters/transporter";

const WORDS = {
  party: { title: "Parties", noun: ["party", "parties"] as [string, string], icon: "people" as const, href: "/transport/parties" },
  transporter: { title: "Transporters", noun: ["transporter", "transporters"] as [string, string], icon: "building" as const, href: "/transport/transporters" },
};

/** Reading and changing parties or transporters. */
function useContacts(side: Side) {
  const { parties, transporters, trips, payments, send } = useTransport();
  const rows: Contact[] = side === "party" ? parties : transporters;
  const path = `/${WORDS[side].noun[1]}`;

  /** Returns the messages for the form. */
  async function save(values: FormValues, editing: Contact | undefined, onSaved: (name: string, id: number) => void) {
    const { id, errors } = await (editing ? send("PUT", `${path}/${editing.id}`, values) : send("POST", path, values));
    if (id) onSaved(values.name.trim(), id);
    return errors;
  }

  const setActive = (ids: number[], active: boolean) => send("PUT", `${path}/active`, { ids, active });
  const remove = (id: number) => send("DELETE", `${path}/${id}`);

  return {
    rows,
    save,
    setActive,
    remove,
    /** A transporter's brokerage. Parties have none. */
    money: (contact: Contact) => account(contact as Transporter, trips, payments),
    bookings: (contact: Contact) => tripsOf(contact, trips).length,
    whyKeep: (contact: Contact) => (side === "party" ? whyKeepParty(contact, trips) : whyKeepTransporter(contact as Transporter, trips, payments)),
  };
}

/** Asks before deleting. When the ledger needs the record, offers to mark it inactive instead. */
function DeleteContact({ side, contact, onDone, onClose }: { side: Side; contact: Contact; onDone: (message: string, deleted: boolean) => void; onClose: () => void }) {
  const { whyKeep: why, remove, setActive } = useContacts(side);
  const reason = why(contact);
  const inactive = {
    label: "Mark inactive",
    run: async () => {
      await setActive([contact.id], false);
      onDone(`${contact.name} marked inactive`, false);
    },
  };
  const erase = {
    label: "Delete",
    danger: true,
    run: async () => {
      await remove(contact.id);
      onDone(`${contact.name} deleted`, true);
    },
  };
  return (
    <ConfirmDialog
      title={reason ? `Cannot delete this ${side}` : `Delete this ${side}?`}
      message={reason || `${contact.name} will be removed for good. This cannot be undone.`}
      confirm={!reason ? erase : contact.active ? inactive : undefined}
      onClose={onClose}
    />
  );
}

export function ContactList({ side }: { side: Side }) {
  const { rows, save, setActive, money, bookings } = useContacts(side);
  const [open, setOpen] = useState<"add" | Contact | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const words = WORDS[side];
  const fleet = (contact: Contact) => contact as Transporter;

  const columns: Column<Contact>[] = [
    { label: side === "party" ? "Party" : "Transporter", cell: ({ name }) => <span title={name}>{name}</span>, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
    { label: "Contact person", cell: ({ contact }) => contact || "–", value: ({ contact }) => contact },
    { label: "Phone", cell: ({ phone }) => formatPhone(phone), value: ({ phone }) => phone },
    { label: "City", cell: ({ city }) => city, value: ({ city }) => city },
    ...(side === "party"
      ? [
          { label: "GSTIN", cell: ({ gstin }: Contact) => gstin || "–", value: ({ gstin }: Contact) => gstin },
          { label: "Bookings", cell: bookings, value: bookings, compare: (a: Contact, b: Contact) => bookings(a) - bookings(b), right: true },
        ]
      : [
          ...(["vehicles", "drivers"] as const).map((key) => ({
            label: key === "vehicles" ? "Vehicles" : "Drivers",
            cell: (one: Contact) => fleet(one)[key].length,
            value: (one: Contact) => fleet(one)[key].length,
            compare: (a: Contact, b: Contact) => fleet(a)[key].length - fleet(b)[key].length,
            right: true,
          })),
          { label: "To receive", cell: (one: Contact) => <span className="font-medium text-ink">{rupees(money(one).due)}</span>, value: (one: Contact) => money(one).due, compare: (a: Contact, b: Contact) => money(a).due - money(b).due, right: true },
        ]),
    statusColumn,
  ];

  const text = (one: Contact) =>
    [one.name, one.contact, one.phone, one.city, one.gstin, ...(side === "party" ? [] : [...fleet(one).vehicles.map(({ number }) => number), ...fleet(one).drivers.map(({ name, phone }) => `${name} ${phone}`)])].join(" ");
  const mark = (active: boolean) => async (picked: Contact[]) => {
    try {
      await setActive(picked.map(({ id }) => id), active);
      notify(`${picked.length} marked ${active ? "active" : "inactive"}`);
    } catch (error) {
      notify((error as Error).message);
    }
  };

  return (
    <>
      <DataTable
        noun={words.noun}
        icon={words.icon}
        rows={rows}
        columns={columns}
        name={({ name }) => name}
        emptyHint={side === "party" ? "Add the companies that give you transport orders." : "Add the transporters you book lorries from."}
        search={{ hint: side === "party" ? "Search name, phone or city" : "Search name, vehicle or driver", text }}
        filter={statusFilter}
        exportName={words.noun[1]}
        bulk={[{ label: "Mark active", run: mark(true) }, { label: "Mark inactive", run: mark(false) }]}
        added={added}
        onAdd={() => setOpen("add")}
        view={words.href}
        onDelete={setOpen}
      />
      {open === "add" && (
        <ContactForm
          side={side}
          onSubmit={(values) =>
            save(values, undefined, (name, id) => {
              setAdded(id);
              notify(`${name} added`);
            })
          }
          onClose={() => setOpen(null)}
        />
      )}
      {open && open !== "add" && <DeleteContact side={side} contact={open} onDone={notify} onClose={() => setOpen(null)} />}
      {toast}
    </>
  );
}

/** One party or transporter: details, and for a transporter its brokerage, vehicles and drivers. */
export function ContactPage({ side, id }: { side: Side; id: number }) {
  const { rows, save, money } = useContacts(side);
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const [toast, notify] = useToast();
  const words = WORDS[side];
  const contact = rows.find((one) => one.id === id);

  if (!contact) return <NotFound side={side} />;
  const { trips, opening, earned, received, due } = money(contact);

  return (
    <>
      <Breadcrumb parent={words.title} href={words.href} current={contact.name} />
      <div className={side === "party" ? "" : "grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]"}>
        <section className="min-w-0 rounded-media bg-canvas shadow-card">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-5 py-4">
            <h2 className="min-w-0 text-section break-words">{contact.name}</h2>
            <ActiveBadge active={contact.active} />
            <div className="ml-auto flex gap-2.5">
              <button type="button" onClick={() => setOpen("delete")} className={`${secondaryClass} text-danger!`}><Icon name="delete" className="size-4" />Delete</button>
              <button type="button" onClick={() => setOpen("edit")} className={buttonClass}><Icon name="edit" className="size-4" />Edit</button>
            </div>
          </div>
          <div className="p-5">
            <Facts
              className="grid-cols-2 md:grid-cols-3"
              facts={[
                ["Contact person", contact.contact],
                ["Phone", formatPhone(contact.phone)],
                ["City", contact.city],
                ["GSTIN", contact.gstin],
                ...(side === "transporter" ? ([["PAN", (contact as Transporter).pan]] as [string, string][]) : []),
                ["Address", contact.address],
              ]}
            />
          </div>
        </section>
        {side === "transporter" && <section className="rounded-media bg-canvas p-5 shadow-card">
          <h2 className="text-body font-semibold text-ink-meta">Brokerage to receive</h2>
          <p className="mt-1 text-kpi tracking-tight text-ink tabular-nums">{rupees(due)}</p>
          <dl className="mt-3 space-y-2 border-t border-line pt-3 text-cell">
            {[["Opening balance", opening], [`Brokerage on ${trips} ${trips === 1 ? "trip" : "trips"}`, earned], ["Received", received]].map(([label, amount]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-ink-meta">{label}</dt>
                <dd className="font-medium text-ink tabular-nums">{rupees(Number(amount))}</dd>
              </div>
            ))}
          </dl>
          <Link href={`/transport/ledger/${id}`} className={`${secondaryClass} mt-4 w-full`}><Icon name="ledger" className="size-4" />Open ledger</Link>
        </section>}
      </div>
      {side === "transporter" && <Fleet transporter={contact as Transporter} notify={notify} />}

      {open === "edit" && <ContactForm side={side} contact={contact} onSubmit={(values) => save(values, contact, (name) => notify(`${name} updated`))} onClose={() => setOpen(null)} />}
      {open === "delete" && (
        <DeleteContact
          side={side}
          contact={contact}
          onDone={(message, deleted) => {
            if (deleted) router.push(words.href);
            else notify(message);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {toast}
    </>
  );
}

const NOT_FOUND = {
  ...WORDS,
  booking: { title: "Bookings", noun: ["booking", "bookings"], icon: "truck" as const, href: "/transport/transport-bookings" },
};

export function NotFound({ side }: { side: keyof typeof NOT_FOUND }) {
  const { title, href, icon, noun } = NOT_FOUND[side];
  return (
    <div className="flex flex-col items-center rounded-media bg-canvas px-6 py-16 text-center shadow-card">
      <span className="flex size-12 items-center justify-center rounded-media bg-band-blue text-primary"><Icon name={icon} className="size-5" /></span>
      <p className="mt-4 text-section text-ink">This {noun[0]} was not found</p>
      <p className="mt-1 text-cell text-ink-meta">It may have been deleted.</p>
      <Link href={href} className={`${secondaryClass} mt-4`}>All {title.toLowerCase()}</Link>
    </div>
  );
}
