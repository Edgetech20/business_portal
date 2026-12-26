import { text, type Errors } from "../../transport/contact.ts";
import type { Bill } from "../bills/bill.ts";
import type { Product } from "../lists.ts";

export function readProduct(form: Record<string, string>, others: Product[]) {
  const errors: Errors = {};
  const product = { name: text(form, "name"), hsn: text(form, "hsn"), gst: Number(text(form, "gst") || NaN), active: form.active !== "no" };
  if (!product.name) errors.name = "Enter the product name.";
  else if (others.some(({ name }) => name.toLowerCase() === product.name.toLowerCase())) errors.name = "A product with this name already exists.";
  if (!/^(\d{4}|\d{6}|\d{8})$/.test(product.hsn)) errors.hsn = "Enter 4, 6 or 8 digits.";
  if (!(product.gst >= 0 && product.gst <= 40)) errors.gst = "Enter a percentage from 0 to 40.";
  return { product, errors };
}

export const whyKeepProduct = ({ id, name }: Product, bills: Bill[]) =>
  bills.some(({ items }) => items.some(({ productId }) => productId === id)) ? `${name} is on a bill, so it cannot be deleted. You can mark it inactive instead.` : "";
