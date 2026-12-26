Transport & Trading BMS
UI/UX Design Guidelines
1. Design Direction

Create a premium, modern business management dashboard for a transport and trading brokerage company.

The interface should feel professional, clean, organized and easy to operate.

Design philosophy:

Light theme throughout the application.
Dark navy sidebar for strong visual contrast.
Minimal visual clutter.
Clear information hierarchy.
Consistent spacing and alignment.
Professional typography.
Subtle borders and shadows.
Data-focused interface.
Easy navigation and quick business operations.

Avoid overly colorful dashboards, excessive gradients, unnecessary animations and oversized cards.

2. Color System
Primary Colors
Element	Color
Sidebar	#14243A
Sidebar Hover	#203752
Sidebar Active	#294D75
Primary Blue	#3276C8
Primary Blue Hover	#2865AE
Main Background	#F5F7FA
Card Background	#FFFFFF
Border	#E7EBF0
Primary Text	#1C2736
Secondary Text	#778396
Muted Text	#A0A9B5
Semantic Colors
Status	Background	Text
Success	#E8F6EE	#218653
Pending	#FFF5E5	#B7791F
Danger	#FDECEC	#D14343
Information	#EAF2FD	#3276C8
Neutral	#EEF1F5	#667085

Use semantic colors only for statuses, notifications and meaningful highlights.

3. Typography

Use Inter as the primary font.

Element	Font Size	Weight
Page Heading	24px	650
Section Heading	17px	600
Card Heading	14px	600
Body Text	14px	400
Table Header	12px	600
Table Content	13px	450
Helper Text	12px	400
KPI Value	25px	650

Maintain comfortable line heights and consistent typography across all modules.

4. Application Layout

Use a two-part application layout:

Dark fixed sidebar.
Light main workspace.
Sidebar
Width: 252px.
Collapsed width: 76px.
Background: #14243A.
Full viewport height.
Fixed positioning.
Independently scrollable navigation.
Smooth collapse and expand transition.
Main Content
Background: #F5F7FA.
Flexible width.
Minimum height: 100vh.
Content padding: 26px 30px.
Responsive layout.
Avoid unnecessary horizontal scrolling.
Top Navigation
Height: 68px.
Background: #FFFFFF.
Bottom border: #E7EBF0.
Search field on the left.
Quick action, notification and profile on the right.
5. Sidebar Navigation Design
Branding Area

At the top:

Company logo.
Company name.
Small subtitle: Business Management.
Navigation Groups

MAIN

Dashboard

BUSINESS OPERATIONS

Trading Deals
Transport Bookings
Brokerage
Purchase
Sales
Inventory

CONTACTS & MASTERS

Parties
Materials
Vehicles
Drivers
Transporters

FINANCE

Accounts Overview
Payments
Receivables
Payables
Expenses
Party Ledger

ANALYTICS

Reports
Business Analytics

ADMINISTRATION

Users & Roles
Settings
Sidebar Interaction
Use Lucide icons.
Icons: 18px.
Navigation labels: 13px.
Active item uses a slightly lighter navy background.
Active indicator: 3px blue vertical line.
Hover background: #203752.
Use subtle rounded corners.
Section labels use muted blue-grey text.
Dropdown menus should expand smoothly.
Display tooltips when collapsed.
6. Dashboard UI

The dashboard should be the primary business overview.

Header

Title: Dashboard

Subtitle: Welcome back. Here's your business overview.

Right side:

Date range selector.
Export button.
Add New Deal button.
KPI Cards

Create four cards per row on desktop.

Total Trading Value
Transport Business
Brokerage Earned
Pending Brokerage
Total Receivables
Total Payables
Monthly Expenses
Net Profit

Card styling:

White background.
1px light border.
12px border radius.
20px padding.
Small icon container.
Clear large value.
Small comparison indicator.
Minimal shadow.
Analytics Section

Use a two-column layout.

Left:

Monthly Brokerage Overview.
Line chart showing brokerage income over time.

Right:

Business Distribution.
Donut chart showing trading vs transport brokerage.
Bottom Section

Left:

Recent Trading Deals.

Right:

Recent Transport Bookings.

Include:

Transaction reference.
Party name.
Amount.
Date.
Status.
7. Page Header Standard

Every module page should follow a consistent header.

Left:

Breadcrumb navigation.
Page title.
Short page description.

Right:

Secondary actions.
Export action.
Primary action.

Example:

Trading Deals

Manage buyer, seller and trading transactions.

[Export] [Filter] [+ Create Deal]

8. Data Table Design

Tables should be clean and highly readable.

Table Container
White background.
1px border.
10px radius.
Overflow handling.
Separate toolbar and pagination.
Table Header
Light background: #F8FAFC.
Font size: 12px.
Font weight: 600.
Text color: #667085.
Height: 44px.
Table Rows
Minimum height: 54px.
Font size: 13px.
Subtle horizontal dividers.
Hover background: #F8FAFC.
Consistent cell padding.
Table Features
Search.
Column filters.
Date filters.
Sorting.
Pagination.
Row selection.
Bulk actions.
Export.
Column visibility.
Action menu.

Use status badges with soft backgrounds instead of solid bright colors.

9. Forms & Data Entry

Forms should prioritize speed and accuracy.

Form Layout
Use two-column grids on desktop.
Single-column layout on mobile.
Group related fields into sections.
Clear section headings.
Consistent input heights.
Input Styling
Height: 42px.
Border: #DDE3EA.
Radius: 7px.
Font size: 13px.
Focus border: Primary Blue.
Focus ring: Subtle blue.
Form Actions

Keep the bottom action area consistent:

Cancel.
Save as Draft.
Save & Continue.

Use sticky action bars for long forms.

10. Module-Specific UI
Trading Deals

Include:

Deal overview cards.
Deal listing table.
Buyer and seller information.
Material details.
Brokerage summary.
Payment status.
Activity timeline.

Use tabs:

Overview | Parties | Material | Brokerage | Payments | Documents | Activity

Transport Bookings

Include:

Booking summary.
Vehicle information.
Driver information.
Loading and unloading details.
Brokerage summary.
Trip status timeline.
Transport documents.

Use tabs:

Overview | Vehicle | Route | Brokerage | Documents | Activity

Brokerage

Include:

Total earned.
Received brokerage.
Pending brokerage.
Disputed brokerage.
Brokerage transaction table.
Date and business-type filters.
Parties

Include:

Party listing.
Party type filters.
Contact details.
Outstanding balance.
Transaction history.
Party ledger.
Accounts

Include:

Financial summary.
Payment listing.
Receivables.
Payables.
Cash and bank balances.
Transaction history.
11. Detail Page Design

For individual deal and booking pages, use a structured detail layout.

Top section:

Reference number.
Current status.
Creation date.
Edit and action buttons.

Main section:

Primary transaction information.
Buyer / seller or customer / transporter cards.
Amount summary.

Side panel:

Payment summary.
Outstanding balance.
Brokerage amount.

Bottom section:

Activity timeline.
Documents.
Notes.
Related transactions.

Use a clear visual separation between transaction information and financial information.

12. Buttons
Primary Button
Background: #3276C8.
Text: White.
Height: 38px.
Radius: 7px.
Secondary Button
Background: White.
Border: #DDE3EA.
Text: #344054.
Ghost Button
Transparent background.
Muted icon and text.
Danger Button
Soft red background or red text.
Use for destructive actions.

Buttons should have subtle hover and active states.

13. Icons

Use Lucide icons consistently.

Recommended icons:

Dashboard: LayoutDashboard
Trading: ArrowLeftRight
Transport: Truck
Brokerage: HandCoins
Parties: Users
Purchase: ShoppingCart
Sales: Receipt
Inventory: Boxes
Payments: Wallet
Expenses: ReceiptText
Reports: ChartNoAxesCombined
Settings: Settings

Use consistent 18px icon sizes in navigation and 20px in action cards.

14. Responsive Design
Desktop: 1440px and above
Expanded sidebar.
Four KPI cards per row.
Two-column charts.
Full-width tables.
Laptop: 1024px–1439px
Expanded or collapsible sidebar.
Two to four KPI cards per row.
Responsive chart layout.
Tablet: 768px–1023px
Collapsible sidebar.
Two KPI cards per row.
Stacked chart sections.
Mobile: Below 768px
Sidebar becomes a drawer.
One KPI card per row or compact two-column grid.
Stacked content.
Responsive tables with controlled horizontal scrolling.
Full-width forms.
15. Interaction & Micro-Animations

Keep interactions subtle.

Sidebar transitions: 180ms.
Dropdown transitions: 150ms.
Button hover transitions: 150ms.
Card hover: very subtle.
Modal opening: 180ms.
Skeleton loaders for data fetching.
Toast notifications for actions.
Confirmation dialogs for destructive actions.

Avoid unnecessary animation and distracting motion.

16. Empty States & Loading States

Create designed empty states for:

No trading deals.
No transport bookings.
No brokerage records.
No parties.
No payments.
No reports available.

Each empty state should include:

Simple illustration or icon.
Clear title.
Short description.
Relevant create action.

Use skeleton loading for tables, dashboard cards and charts.

17. Accessibility
Maintain sufficient text contrast.
Provide keyboard navigation.
Use visible focus indicators.
Use descriptive labels.
Do not communicate status using color alone.
Support screen readers.
Keep clickable areas comfortably sized.
18. Overall Design Quality

The final application should resemble a premium, modern SaaS ERP platform.

Design inspiration:

Linear's clean navigation.
Stripe's financial dashboard clarity.
Modern enterprise ERP layouts.
Minimal CRM interfaces.

Do not copy any particular product directly.

Final visual direction:

Dark navy sidebar + white topbar + light grey workspace + white cards + blue primary actions.

The application must feel like a professional financial and operations platform, not a generic admin template.

Maintain visual consistency across every module and every page.