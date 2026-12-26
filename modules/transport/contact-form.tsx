import { FormDialog, FormSection, StatusField, type FormErrors, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import type { Contact, Side } from "./contact";

type Props = {
  side: Side;
  /** The one being edited. Left out when adding. */
  contact?: Contact & { pan?: string };
  onSubmit: (values: FormValues) => Promise<FormErrors>;
  onClose: () => void;
};

/** Add or edit a party or a transporter. The opening balance can only be typed when adding. */
export function ContactForm({ side, contact, onSubmit, onClose }: Props) {
  const transporter = side === "transporter";
  return (
    <FormDialog title={`${contact ? "Edit" : "Add"} ${side}`} submitLabel={contact ? "Save changes" : `Add ${side}`} onSubmit={onSubmit} onClose={onClose}>
      {(field) => (
        <>
          <FormSection>Contact</FormSection>
          <Field {...field("name")} label={transporter ? "Transporter name" : "Party name"} defaultValue={contact?.name} maxLength={100} autoFocus />
          <Field {...field("contact")} label="Contact person (optional)" defaultValue={contact?.contact} maxLength={60} />
          <Field {...field("phone")} label="Phone" type="tel" defaultValue={contact?.phone} maxLength={16} />
          <Field {...field("city")} label="City" defaultValue={contact?.city} maxLength={60} />
          <div className="sm:col-span-2">
            <Field {...field("address")} label="Address (optional)" defaultValue={contact?.address} maxLength={200} />
          </div>
          <FormSection>{transporter ? "Tax and account" : "Tax"}</FormSection>
          <Field {...field("gstin")} label="GSTIN (optional)" defaultValue={contact?.gstin} maxLength={18} className="uppercase" />
          {transporter && <Field {...field("pan")} label="PAN (optional)" defaultValue={contact?.pan} maxLength={12} className="uppercase" />}
          {transporter && !contact && (
            <Field {...field("opening")} label="Opening balance in ₹ (optional)" inputMode="numeric" maxLength={14} hint="Brokerage they already owe you." />
          )}
          <StatusField active={contact?.active} />
        </>
      )}
    </FormDialog>
  );
}
