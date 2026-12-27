"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Facts, FormDialog, FormSection } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { useToast } from "@/components/ui/toast";
import { formatPhone } from "../../transport/contact";
import { useTrading } from "../store";

export function SettingsPage() {
  const { business, send } = useTrading();
  const [editing, setEditing] = useState(false);
  const [toast, notify] = useToast();
  return (
    <div className="max-w-4xl">
      <Panel title="Business details" action={<Button onClick={() => setEditing(true)}><Icon name="edit" className="size-4" />Edit</Button>}>
        <div className="border-t border-line p-5">
          <Facts
            className="grid-cols-1 sm:grid-cols-2"
            facts={[["Name", business.name], ["GSTIN", business.gstin], ["Phone", business.phone && formatPhone(business.phone)], ["Address", business.address], ["Bank", business.bank], ["Account number", business.account], ["IFSC", business.ifsc], ["UPI ID", business.upi], ["Terms on invoices", business.terms]]}
          />
        </div>
      </Panel>
      {editing && (
        <FormDialog
          title="Edit business details"
          submitLabel="Save changes"
          onSubmit={async (values) => {
            const { id, errors } = await send("PUT", "/business", values);
            if (id) notify("Business details saved");
            return errors;
          }}
          onClose={() => setEditing(false)}
        >
          {(field) => (
            <>
              <FormSection>Business</FormSection>
              <Field {...field("name")} label="Name" defaultValue={business.name || "Joy Guru Trading"} maxLength={100} />
              <Field {...field("gstin")} label="GSTIN (optional)" defaultValue={business.gstin} maxLength={18} className="uppercase" hint="Needed for GST invoices." />
              <Field {...field("phone")} label="Phone (optional)" type="tel" defaultValue={business.phone} maxLength={16} />
              <Field {...field("address")} label="Address (optional)" defaultValue={business.address} maxLength={200} />
              <FormSection>Payment details</FormSection>
              <Field {...field("bank")} label="Bank and branch (optional)" defaultValue={business.bank} maxLength={100} />
              <Field {...field("account")} label="Account number (optional)" inputMode="numeric" defaultValue={business.account} maxLength={20} />
              <Field {...field("ifsc")} label="IFSC (optional)" defaultValue={business.ifsc} maxLength={11} className="uppercase" />
              <Field {...field("upi")} label="UPI ID (optional)" defaultValue={business.upi} maxLength={100} />
              <div className="sm:col-span-2"><Field {...field("terms")} label="Terms on invoices (optional)" defaultValue={business.terms} maxLength={500} /></div>
            </>
          )}
        </FormDialog>
      )}
      {toast}
    </div>
  );
}
