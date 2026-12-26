"use client";

import { useState } from "react";
import { ActiveBadge, DataTable, statusColumn, statusFilter } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, StatusField, ViewDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { Product } from "../lists";
import { useTrading } from "../store";
import { whyKeepProduct } from "./product";

type Open = { how: "add" | "view" | "edit" | "delete"; product?: Product } | null;

/** What is bought and sold. There is no stock: a product only names the line on a bill and its GST. */
export function ProductsPage() {
  const { products, bills, send } = useTrading();
  const [open, setOpen] = useState<Open>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const product = open?.product;
  const reason = product ? whyKeepProduct(product, bills) : "";

  return (
    <>
      <DataTable
        noun={["product", "products"]}
        icon="product"
        rows={products}
        columns={[
          { label: "Product", cell: ({ name }) => name, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
          { label: "HSN", cell: ({ hsn }) => hsn, value: ({ hsn }) => hsn },
          { label: "GST", cell: ({ gst }) => `${gst}%`, value: ({ gst }) => gst, compare: (a, b) => a.gst - b.gst, right: true },
          statusColumn,
        ]}
        name={({ name }) => name}
        emptyHint="Add each cement brand and grade you deal in."
        search={{ hint: "Search product or HSN", text: ({ name, hsn }) => `${name} ${hsn}` }}
        filter={statusFilter}
        exportName="products"
        added={added}
        onAdd={() => setOpen({ how: "add" })}
        view={(row) => setOpen({ how: "view", product: row })}
        onDelete={(row) => setOpen({ how: "delete", product: row })}
      />
      {open && (open.how === "add" || open.how === "edit") && (
        <FormDialog
          key="form"
          title={product ? "Edit product" : "Add product"}
          submitLabel={product ? "Save changes" : "Add product"}
          onSubmit={async (values) => {
            const { id, errors } = await (product ? send("PUT", `/products/${product.id}`, values) : send("POST", "/products", values));
            if (id) {
              if (!product) setAdded(id);
              notify(`${values.name.trim()} ${product ? "updated" : "added"}`);
            }
            return errors;
          }}
          onClose={close}
        >
          {(field) => (
            <>
              <div className="sm:col-span-2"><Field {...field("name")} label="Product name" placeholder="Brand and grade, such as PPC or OPC 53" defaultValue={product?.name} maxLength={100} autoFocus /></div>
              <Field {...field("hsn")} label="HSN code" inputMode="numeric" defaultValue={product?.hsn ?? "2523"} maxLength={8} />
              <Field {...field("gst")} label="GST in %" inputMode="decimal" defaultValue={product?.gst ?? 18} maxLength={5} />
              <StatusField active={product?.active} />
            </>
          )}
        </FormDialog>
      )}
      {open?.how === "view" && product && (
        <ViewDialog key="view" title={product.name} facts={[["HSN code", product.hsn], ["GST", `${product.gst}%`], ["Status", <ActiveBadge key="status" active={product.active} />]]} onEdit={() => setOpen({ how: "edit", product })} onClose={() => setOpen((now) => (now?.how === "view" ? null : now))} />
      )}
      {open?.how === "delete" && product && (
        <ConfirmDialog
          title={reason ? "Cannot delete this product" : "Delete this product?"}
          message={reason || `${product.name} will be removed for good. This cannot be undone.`}
          confirm={
            !reason
              ? { label: "Delete", danger: true, run: async () => { await send("DELETE", `/products/${product.id}`); notify(`${product.name} deleted`); } }
              : product.active
                ? { label: "Mark inactive", run: async () => { await send("PUT", "/products/active", { ids: [product.id], active: false }); notify(`${product.name} marked inactive`); } }
                : undefined
          }
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}
