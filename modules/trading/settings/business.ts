import { code, readPhone, text, type Errors } from "../../transport/contact.ts";
import type { Business } from "../lists.ts";

export const NO_BUSINESS: Business = { name: "", address: "", phone: "", gstin: "", bank: "", account: "", ifsc: "", upi: "", terms: "" };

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
    terms: text(form, "terms"),
  };
  if (!business.name) errors.name = "Enter the business name.";
  if (business.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(business.gstin)) errors.gstin = "Enter a valid 15-character GSTIN.";
  if (business.account && !/^\d{6,20}$/.test(business.account)) errors.account = "Enter the account number in digits.";
  if (business.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(business.ifsc)) errors.ifsc = "Enter a valid 11-character IFSC.";
  if (business.upi && !/^[\w.-]+@[\w.-]+$/.test(business.upi)) errors.upi = "Enter a valid UPI ID.";
  return { business, errors };
}
