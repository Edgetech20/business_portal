import type { BusinessModule } from "../types";

export const tradingModule: BusinessModule = {
  slug: "trading",
  name: "Joy Guru Trader",
  shortName: "Trader",
  tagline: "Business Management",
  summary: "Cement sales, purchases and what is pending.",
  groups: [
    {
      label: "Main",
      screens: [{ slug: "dashboard", name: "Dashboard", detail: "Welcome back. Here's your business overview.", icon: "dashboard" }],
    },
    {
      label: "Operations",
      screens: [
        { slug: "sales", name: "Sales", detail: "Invoices to customers and what is pending on each.", icon: "invoice" },
        { slug: "purchases", name: "Purchases", detail: "Bills from suppliers and what is left to pay.", icon: "bag" },
      ],
    },
    {
      label: "Masters",
      screens: [
        { slug: "customers", name: "Customers", detail: "Direct customers, sub dealers and retailers, with their ledgers.", icon: "people" },
        { slug: "suppliers", name: "Suppliers", detail: "Who you buy from, with their ledgers.", icon: "building" },
        { slug: "products", name: "Products", detail: "Cement brands and grades, sold by the bag.", icon: "product" },
      ],
    },
    {
      label: "Finance",
      screens: [
        { slug: "payments", name: "Payments", detail: "Received from customers and paid to suppliers.", icon: "rupee" },
        { slug: "ledger", name: "Ledger", detail: "Every purchase and sale, with prices, payments and full history.", icon: "ledger" },
      ],
    },
    {
      label: "Reports",
      screens: [{ slug: "reports", name: "Reports", detail: "Sales, purchases and payments by date, customer, supplier or product.", icon: "report" }],
    },
    {
      label: "Administration",
      screens: [
        { slug: "whatsapp", name: "WhatsApp", detail: "What is sent, to whom and when, and the number it goes from.", icon: "message" },
        { slug: "settings", name: "Settings", detail: "Details printed on invoices.", icon: "settings" },
      ],
    },
  ],
};
