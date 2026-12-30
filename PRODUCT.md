# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Frontend: Next.js (App Router), TypeScript, Tailwind CSS. Backend: Node, MySQL (XAMPP on the development computer) with Prisma 7. Hosting: Hostinger web hosting (HOSTINGER.md), or an Ubuntu VPS (deploy.sh). Later: server-side PDF.

## Users
Office staff and the owner of two businesses in Burdwan, West Bengal. Roles: SUPER_ADMIN, TRANSPORT_STAFF, TRADING_STAFF.

## Product Purpose
A public website for Joy Guru Transport, and one portal for Joy Guru Transport (truck brokerage) and Joy Guru Trader (buying and selling cement).

Joy Guru Transport is a middleman. A party (a company) gives it a transport order; it books a lorry from a transporter to carry the load, and the transporter pays it brokerage. The freight is settled between the party and the transporter, so the portal does not record it. The brokerage ledger is for Joy Guru's own management. Vehicles and drivers belong to a transporter and are kept inside that transporter's record, not as separate screens.

One lorry can carry up to six loads. Each load has its own party, material, weight, pickup and drop, and one party can have several loads. The booking still has one brokerage.

A vehicle and its driver are one record under the transporter. A booking starts from the vehicle number, which fills in the transporter, driver and brokerage. It keeps its own copy of the driver, so another driver can be typed for one trip.

Brokerage is a fixed amount per trip, set by the lorry's tyres and tonne capacity on the Brokerage Rates screen. Staff can change a rate at any time, and can change the amount on a single booking. A booking keeps the amount it was saved with.

Joy Guru Trader buys cement from suppliers and sells it to direct customers, sub dealers and retailers, for cash or on credit. It keeps no stock. GST is switched on or off on each bill, and Settings can turn it off for all new bills. GST sales are numbered GST/26-27/001 and the others INV/26-27/001, from 1 each financial year. A payment is one sum: it clears the opening balance, then the oldest bills, and anything over is an advance. Sales are not linked to purchases, so gross profit is sales less purchases for a period, before GST.

## Capabilities and Constraints
- Login asks only for email/username and password. The server decides the role and landing page.
- SUPER_ADMIN lands on the portal selector; TRANSPORT_STAFF on /transport/dashboard; TRADING_STAFF on /trading/purchases.
- Roles are fixed: Owner (SUPER_ADMIN), Transport staff and Trader staff. Only the Owner sees and manages Users & Roles, in the account menu.
- Staff are locked to their own business, enforced on the server.
- Password reset is automatic, by emailed link, with no administrator step. The screen exists; sending needs an email service.
- Entries are reversed, never silently deleted.
- Both businesses are saved in MySQL through the API. Trader's tables start with `trade_`.
- A wrong Trader bill is cancelled, never deleted, so its number stays used.
- WhatsApp is a trial of Baileys, an unofficial library. Trader and Transport each link their own spare number: each on its own WhatsApp page. Only the owner links them, and they send whoever is logged in. WhatsApp can block those numbers. Without a link, a message opens in the staff member's own WhatsApp.
- Each WhatsApp page has message templates, all off at first: who gets each one (party, transporter, driver or another number), when it goes (booking added, lorry booked, lorry left, delivered, brokerage received, days after delivery while brokerage is pending, or only by hand), its text, and whether it is active. Active ones go by themselves. Parties and drivers can never be sent brokerage, and a party sees only its own loads. A booking, step or payment dated more than 3 days ago sends nothing, so typing in old records messages nobody. Trader's can go when a sale or purchase is added, a customer pays, a supplier is paid, or some days after a sale's pay by date while it is pending. Money paid on the spot sends the sale's message only. Every message is kept in Sent messages, where one that failed can be sent again. The login is kept in the `whatsapp_login` table, so treat a copy of the database like a password.
- The API runs inside Next.js (`pages/api/[...path].ts`), so there is one program and one port.
- `npm run set-password` needs a command line. On web hosting, the first owner's password comes from `FIRST_PASSWORD`. See HOSTINGER.md.
- Passwords are saved as salted scrypt hashes. A login lasts 12 hours in an HttpOnly cookie, and the database keeps only a hash of it. Five wrong passwords lock that account's login for 15 minutes. The backend checks the login and role on every request.
- `npm run set-password`, run on the server computer, gives the first owner a new random password; add `-- <username>` for someone else.
- Use HTTPS before the portal is opened outside the office. Over plain HTTP, passwords can be read on the network.

- System Logs (`/portal/logs`, Owner only) keeps every login, change with before and after, WhatsApp message and server error in the `logs` table. Changes are saved together with their entry. Nothing in the portal can edit or delete an entry. Passwords are never written there; WhatsApp message texts are.

## Website
- One public page, for Transport only. Trader is never mentioned on it. It speaks to companies with a load and to lorry owners.
- `domain.com` is the website and `domain.com/portal` the portal, in one app with one database.
- Enquiries open the visitor's own WhatsApp with the message typed in. Nothing is saved.
- The Owner edits it on `/portal/website`: every text, the contact details, the lorry sizes, the questions, any number of contact details for the footer, and extra sections. A section starts from a ready-made design or a blank canvas and is built from blocks (heading, text, picture, card, number, list, customer words, table, button, video, line), which can be dragged, resized and undone. `modules/website/design.ts` lists every block and design. The editor shows the website beside the settings, with changes that are not saved yet; clicking a text there opens its setting. Plan a load, Lorry owners, Questions and each extra section can be turned off, which keeps their content. Without Plan a load, the button at the top calls the office. Saving puts it on the website at once. The drawings are not editable. The original wording is in `modules/website/content.ts`, and is used for whatever was not changed.
- The email is still empty, and the address is only the town.

## Running
Start MySQL in XAMPP, then `npm run dev`. It updates the database's tables, then starts the backend (port 4000) and the frontend (port 3000) together. `npm run db:seed` fills an empty database with sample records. After changing `schema.prisma`, run `npm run db:migrate`. Settings are in `backend/.env`.

## Code Structure
- `backend/` is the API: `prisma/` has the tables and migrations, `src/<business>/` has that business's routes. The frontend passes `/api` on to it.
- `backend/data/roads.json` has India's main roads from OpenStreetMap (ODbL, December 2026). The booking map finds routes on it, so no route is sent to a map service.
- The checks on what people type live in `modules/<business>/` and the backend runs them. The browser does not decide what is saved.
- `modules/website/` is the public page. `app/page.tsx` shows it.
- `modules/<business>/` holds one business: `module.ts` (menu and screens), its data and calculations, and a folder per screen.
- `app/<business>/` holds only routes. A menu item without its own folder shows the "not built yet" page.
- `components/` holds what both businesses share: `layout/`, `ui/`, `brand/`.
- Transport's Payments, Expenses, Brokerage Ledger and Reports are built.

## Brand Commitments
Clean, industrial/enterprise UI. Light theme only, no dark mode. design.md is the visual spec; its tokens live in app/globals.css. No logo supplied; the number-plate wordmark is a proposal.

## Open Decisions (assumed, not confirmed by the client)
- When a lorry carries several loads, brokerage is charged once for the lorry, not once for each load.
- The amounts on the Brokerage Rates screen are samples until the client gives the real ones.
- The website says a company pays Joy Guru nothing, that small loads can share a lorry, and gives the usual tonnes for each number of tyres (6 to 18 tyres, 10 to 40 tonnes).
- An unknown vehicle number blocks the save and prompts for vehicle and transporter.
- Cement freight counts only when it is charged on the bill, and is taxed at the highest GST rate on that bill.
- Cement rates are typed before GST. A customer without a GSTIN is billed as being in the same state.
