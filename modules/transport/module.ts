import type { BusinessModule } from "../types";

export const transportModule: BusinessModule = {
  slug: "transport",
  name: "Joy Guru Transport",
  shortName: "Transport",
  tagline: "Business Management",
  summary: "Transport orders and lorry bookings.",
  groups: [
    {
      label: "Main",
      screens: [{ slug: "dashboard", name: "Dashboard", detail: "Welcome back. Here's your business overview.", icon: "dashboard" }],
    },
    {
      label: "Operations",
      screens: [
        { slug: "website-requests", name: "Website Requests", detail: "Orders and lorry offers sent from the website.", icon: "globe" },
        { slug: "transport-bookings", name: "Transport Bookings", detail: "Orders from parties and the lorry booked for each.", icon: "truck" },
        { slug: "brokerage", name: "Brokerage", detail: "What transporters owe you on each booking.", icon: "brokerage" },
      ],
    },
    {
      label: "Masters",
      screens: [
        { slug: "parties", name: "Parties", detail: "Companies that give you transport orders.", icon: "people" },
        { slug: "transporters", name: "Transporters", detail: "Who you book lorries from, with their vehicles and drivers.", icon: "building" },
        { slug: "brokerage-rates", name: "Brokerage Rates", detail: "Fixed brokerage for each lorry size, by tyres and capacity.", icon: "rate" },
      ],
    },
    {
      label: "Finance",
      screens: [
        { slug: "payments", name: "Payments", detail: "Brokerage received from transporters.", icon: "rupee" },
        { slug: "expenses", name: "Expenses", detail: "Office and running costs.", icon: "expense" },
        { slug: "ledger", name: "Brokerage Ledger", detail: "Brokerage earned, received and due from each transporter.", icon: "ledger" },
      ],
    },
    {
      label: "Reports",
      screens: [
        { slug: "reports", name: "Reports", detail: "Brokerage, payments and expenses by date, party or transporter.", icon: "report" },
      ],
    },
    {
      label: "Administration",
      screens: [{ slug: "whatsapp", name: "WhatsApp", detail: "What is sent, to whom and when, and the number it goes from.", icon: "message" }],
    },
  ],
};
