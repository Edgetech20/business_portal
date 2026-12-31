"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable } from "@/components/ui/data-table";
import { ViewDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { rupees } from "@/lib/format";
import { shortDate, TwoLines } from "../../transport/ledger/ledger-page";
import { useTrading } from "../store";
import { paymentMessage } from "../whatsapp/messages";
import { NotifyButton } from "../whatsapp/notify";
import { canReverse, receiptRef, type Payment } from "./payment";
import { PaymentButtons, PaymentForm, PaymentName } from "./payment-form";

const paidBy = ({ reverses, mode }: Payment) => (reverses ? `Cancels ${receiptRef(reverses)}` : mode);

/** Money received from customers and paid to suppliers. A wrong one is reversed or deleted, never edited. */
export function PaymentsPage() {
  const lists = useTrading();
  const { contacts, payments } = lists;
  const [open, setOpen] = useState<"add" | Payment | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const whoIs = ({ contactId }: Payment) => contacts.find(({ id }) => id === contactId)!;
  const typeOf = (row: Payment) => (row.reverses ? "Reversal" : whoIs(row).kind === "customer" ? "Received" : "Paid");
  const badge = (row: Payment) => <Badge tone={row.reverses ? "neutral" : whoIs(row).kind === "customer" ? "ok" : "info"}>{typeOf(row)}</Badge>;
  const saved = (message: string, id: number) => {
    if (id) setAdded(id);
    notify(message);
  };

  return (
    <>
      <DataTable
        noun={["payment", "payments"]}
        icon="rupee"
        rows={payments}
        columns={[
          { label: "Payment", cell: (row) => <PaymentName payment={row} />, value: ({ id }) => receiptRef(id), compare: (a, b) => b.date.localeCompare(a.date) || b.id - a.id },
          { label: "Date", cell: ({ date }) => shortDate(date), value: ({ date }) => date },
          { label: "Type", cell: badge, value: typeOf },
          { label: "Customer or supplier", cell: (row) => <Link href={`/trading/${whoIs(row).kind}s/${row.contactId}`} className="hover:text-primary-deep hover:underline">{whoIs(row).name}</Link>, value: (row) => whoIs(row).name, compare: (a, b) => whoIs(a).name.localeCompare(whoIs(b).name) },
          { label: "Paid by", cell: (row) => (row.reference ? <TwoLines top={paidBy(row)} below={row.reference} /> : paidBy(row)), value: (row) => [paidBy(row), row.reference].filter(Boolean).join(", ") },
          { label: "Amount", cell: ({ amount }) => <span className="font-semibold text-ink">{rupees(amount)}</span>, value: ({ amount }) => amount, compare: (a, b) => a.amount - b.amount, right: true },
        ]}
        name={({ id }) => receiptRef(id)}
        emptyHint="Record what customers pay you and what you pay suppliers."
        search={{ hint: "Search payment, name or reference", text: (row) => [receiptRef(row.id), whoIs(row).name, paidBy(row), row.reference].join(" ") }}
        filter={{ label: "All payments", options: [["Received", "Received"], ["Paid", "Paid"], ["Reversal", "Reversals"]], match: (row, choice) => typeOf(row) === choice }}
        date={({ date }) => date}
        exportName="trading-payments"
        added={added}
        onAdd={() => setOpen("add")}
        addLabel="Record payment"
        view={setOpen}
        action={(row) => (
          <>
            {canReverse(row, payments) && <NotifyButton row contact={whoIs(row)} payment={row} message={() => paymentMessage(row, whoIs(row), lists)} notify={notify} />}
            <PaymentButtons payment={row} onSaved={saved} />
          </>
        )}
      />
      {open === "add" && <PaymentForm onSaved={saved} onClose={() => setOpen(null)} />}
      {open && open !== "add" && (
        <ViewDialog
          title={receiptRef(open.id)}
          onClose={() => setOpen(null)}
          facts={[
            ["Type", badge(open)],
            ["Amount", rupees(open.amount)],
            [whoIs(open).kind === "customer" ? "Customer" : "Supplier", whoIs(open).name],
            ["Date", shortDate(open.date)],
            [open.reverses ? "Reversal" : "Paid by", paidBy(open)],
            ["Reference number", open.reference],
          ]}
        />
      )}
      {toast}
    </>
  );
}
