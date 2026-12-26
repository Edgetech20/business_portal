import type { Metadata } from "next";
import { ProductsPage } from "@/modules/trading/products/products-page";

export const metadata: Metadata = { title: "Products" };

export default function Page() {
  return <ProductsPage />;
}
