import { code, readPhone, text, type Errors } from "../../transport/contact.ts";
import type { Business } from "../lists.ts";
import { cleanRich } from "../../../lib/rich-text.ts";

/** Usual terms for selling cement on credit. Printed until the business saves its own. */
export const STANDARD_TERMS = `<ol>${[
  "<b>Payment:</b> Payment is due by the date on this invoice, or on delivery if no date is given. Interest at 18% a year may be charged on overdue amounts.",
  "<b>Cheques:</b> Payment by cheque counts only once the cheque has cleared.",
  "<b>Delivery:</b> Check the number and condition of the bags on delivery. Shortage or damage must be written on the delivery challan at that time. Later claims will not be accepted.",
  "<b>Storage:</b> Keep cement in a dry, covered place, off the floor. We are not responsible for bags that get wet or set after delivery.",
  "<b>Returns:</b> Goods once sold will not be taken back or exchanged.",
  "<b>Quality:</b> Quality is as certified by the manufacturer. Complaints about quality must be made in writing before the cement is used.",
  "<b>Ownership:</b> The goods remain ours until this invoice is paid in full. The risk passes to the buyer on delivery.",
  "<b>Disputes:</b> All disputes are subject to the courts at Burdwan, West Bengal only. E. & O. E.",
].map((term) => `<li>${term.replace("&", "&amp;")}</li>`).join("")}</ol>`;

export const NO_BUSINESS: Business = { name: "", address: "", phone: "", gstin: "", bank: "", account: "", ifsc: "", upi: "", terms: STANDARD_TERMS, gstOn: true, showGstin: false };

export function readBusiness(form: Record<string, string>) {
  const errors: Errors = {};
  const business: Business = {
    name: text(form, "name"),
    address: text(form, "address"),
    phone: text(form, "phone") && readPhone(form, errors),
    gstin: code(form, "gstin"),
    bank: text(form, "bank"),
    account: code(form, "account"),
    ifsc: code(form, "ifsc"),
    upi: text(form, "upi"),
    terms: cleanRich(text(form, "terms")),
    gstOn: form.gstOn !== "no",
    showGstin: form.showGstin === "yes",
  };
  if (!business.name) errors.name = "Enter the business name.";
  if (business.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(business.gstin)) errors.gstin = "Enter a valid 15-character GSTIN.";
  if (business.account && !/^\d{6,20}$/.test(business.account)) errors.account = "Enter the account number in digits.";
  if (business.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(business.ifsc)) errors.ifsc = "Enter a valid 11-character IFSC.";
  if (business.upi && !/^[\w.-]+@[\w.-]+$/.test(business.upi)) errors.upi = "Enter a valid UPI ID.";
  if (business.terms.length > 5000) errors.terms = "This is too long. Shorten the terms.";
  return { business, errors };
}
