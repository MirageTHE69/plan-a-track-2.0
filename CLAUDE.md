# Plan A Track (plannertech.in): project guide

Read this first, along with `AGENTS.md`. It covers what the product is, where it runs, how to run it locally, how to deploy, how the code fits together, every feature built so far, and the rules for changing it.

**Then read `docs/HANDOVER.md`:** the current state, how to start the local copy each session, and the next job (the first deploy from this repo, step by step).

## What it is

Plan A Track is a multi-tenant SaaS for catering businesses in India, mostly in Gujarat. Each caterer (a tenant) runs the whole job in it:
- enquiries, quotations and bookings (orders);
- the menu, packages and recipes;
- kitchen, purchase and stock, cutlery, staff;
- billing (GST invoices) and reports.

Client documents (quotation, confirmation, menu card, invoice, letterhead menu) print in English, Hindi or Gujarati. Live customers include Shyam Caterers (Vadodara) and Book A Caterer.

## Where it runs

| Thing | Value |
|---|---|
| Live site | https://plannertech.in (public home `/welcome`, platform admin `/admin`) |
| Server | DigitalOcean droplet `64.227.182.230`, Ubuntu 24.04, 1 vCPU, 1 GB RAM (Bangalore) |
| Site folder | `/var/www/sites/plan-a-track` |
| Releases | `releases/<yyyymmdd-name>/` (source, `node_modules`, `.next`); `current` is a symlink to the live one |
| Settings | `shared/.env.production` (root and www-data only) |
| Uploaded media | `uploads/media/<tenant id>/...` (customer files; back up before any move) |
| App service | systemd `plan-a-track.service`: user www-data, `npm run start -- -p 3000 -H 127.0.0.1` in `current` |
| Web server | nginx in front (plannertech.in, www, and an sslip.io name), certificates by certbot |
| Database | PostgreSQL 16 on the droplet, database `plan_a_track` |
| Git | https://github.com/MirageTHE69/plan-a-track-2.0 (this repo, from 30 Nov 2026). The older Supabase-era repo, carnage2021/plan-a-track-v1.0, is history only. |

History: until 24 Nov 2026 the app ran on Vercel with Supabase (Postgres, Auth, Storage). DevOps moved it to the droplet: their own PostgreSQL, sign-in and file storage, behind a layer that keeps the old Supabase-style calls working (see "How the code works").

## Stack

| Part | Choice |
|---|---|
| Framework | Next.js 16.4 (App Router, Turbopack), React 19.3, TypeScript, Node 22 |
| Data | PostgreSQL 16 with row-level security per tenant, reached only through the app's own API routes |
| Sign-in | Email and password, bcrypt hashes, signed session tokens (jose, HS256, 7 days) kept in the browser's localStorage and sent as `Authorization: Bearer`. Reset links last 15 minutes and stop working after a password change |
| Files | On the server's disk (`UPLOAD_DIR/media/<tenant>/...`), served by `/api/local/storage/public/media/...` |
| Email | Password reset and magic links by Resend, SMTP or the Gmail API, set up in `/admin` |
| State | Zustand stores in `lib/` (`store.ts` is the main one) |
| Styling | Tailwind CSS v4, components in `components/ui` |
| Excel | `read-excel-file` (all sheets), `exceljs` for the example files |
| PDF | `/api/pdf` opens the `/print/[kind]/[id]` page in headless Chrome (`CHROME_PATH`) and saves it as A4; `pdf-lib` lays menus over uploaded letterheads |

**Next.js 16 differs from older versions.** Check `node_modules/next/dist/docs/` before using a Next API you are unsure of.

## Settings (environment)

Never committed (`.env*` is git-ignored). Production values exist only in `shared/.env.production` on the server.

| Name | What |
|---|---|
| `DATABASE_URL` | The app's login, `plan_authenticator` (row-level security applies) |
| `DATABASE_ADMIN_URL` | `plan_admin` (bypasses row-level security; server-side admin work only) |
| `LOCAL_AUTH_SECRET` | Signs session, reset and magic-link tokens. Changing it signs everyone out |
| `UPLOAD_DIR` | Folder holding `media/` |
| `APP_ORIGIN` | Public address, used in email links |
| `CHROME_PATH` | Chrome or chrome-headless-shell for PDFs (the server has none installed by the OS) |
| `RESEND_API_KEY`, `MAIL_FROM` | Optional email by Resend; otherwise SMTP or Gmail from `/admin` |

## Run it locally (Windows, this machine)

Everything local lives in one folder, `scratch\PLANNERTECH-workspace`: `plannertech/` is this repo (open it in VS Code), `tools/` and `export/` sit beside it (not in git). `tools/` holds:
- `node22/`: portable Node 22.23.5, the server's version. The machine's own Node is 20.12, which cannot build this app (Tailwind's `magic-string` is ESM-only). Put it first on the Windows PATH, in PowerShell: `$env:Path = "<tools>\node22;" + $env:Path`.
- PostgreSQL 16 from the npm package `@embedded-postgres/windows-x64` (the EDB installer download is blocked here). Data in `pgdata/`; start it with `node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe -D pgdata -o "-p 5432 -c listen_addresses=localhost" -l pg.log start`. Superuser `postgres`, and the roles `plan_authenticator` and `plan_admin` with local-only passwords set in `load-db.cjs` and used by `.env.local` (neither is in git).
- `load-db.cjs <db.sql>`: drops and reloads `plan_a_track` from a plain dump of the live database (`pg_dump --inserts --rows-per-insert=200 plan_a_track` on the server), creating the same roles.
- `smoke.mjs <url> <out>`: signs in as Shyam on the local copy (it sets a local-only password, `localtest123`), opens the main screens and downloads every order PDF.

```powershell
node node_modules/next/dist/bin/next build      # run again if it stops once on the security notice
node node_modules/next/dist/bin/next start -p 3210 -H 0.0.0.0   # http://localhost:3210
node node_modules/typescript/bin/tsc --noEmit; node node_modules/eslint/bin/eslint.js <files>
```

`.env.local` for the local copy points `DATABASE_URL` / `DATABASE_ADMIN_URL` at `localhost:5432/plan_a_track`, `UPLOAD_DIR` at `plannertech/uploads` (a copy of the server's media) and `APP_ORIGIN` at `http://localhost:3210`, with its own `LOCAL_AUTH_SECRET`. Real customer data is in the local copy: keep it on this machine.

## Deploy (always ask the owner first)

1. Commit and push to GitHub.
2. Back up: `pg_dump -Fc plan_a_track` to `/root/backup-<date>.dump`, plus `uploads/` if files move.
3. Upload the source (without `node_modules`, `.next`, `uploads`) to a new `releases/<yyyymmdd-name>/`, run `npm ci` and `npm run build` there (the droplet has 1 GB of RAM: stop nothing, but expect a few minutes).
4. Run any new SQL in `supabase/migrations/` or `scripts/` against `plan_a_track`, after the backup.
5. Point `current` at the new release, `systemctl restart plan-a-track`, check https://plannertech.in and a PDF download.
6. Keep the previous release: rolling back is pointing `current` back and restarting.

## Folder map

```
app/(app)/        signed-in screens: quotations, orders, menu, kitchen, purchase, recipes, cutlery,
                  staff, payments, reports, import, settings, calendar, calculator, public-menu, ...
app/(auth)/       login, setup wizard, reset password
app/(policies)/   privacy and terms pages
app/admin/        platform administration (tenants, plans, payments, support, email setup, changelog)
app/booking/      full-screen "booking mode" (client, menu, extras, confirm), used at the client's table
app/estimate/     the Cost Calculator editor
app/print/        printable documents; /api/pdf turns them into PDFs
app/api/local/    the self-hosted backend: auth (login, magic, forgot/reset password), query, storage
app/api/          signup, pdf, team, admin, reset-data, starter-supply, razorpay (switched off)
components/sales/ quotation and booking forms, service cards, per-event charges, documents
components/menu/  dishes, categories (drag and drop, A to Z), packages
components/documents/ PDF documents: event PDFs, bills, work orders, small quotation, letterhead menu
lib/local/        database pool and query executor, auth (bcrypt, jose), browser client, email (Resend, SMTP, Gmail)
lib/supabase/     supabase() and the admin client, now backed by lib/local (same calling style as before)
lib/store.ts      main store: load, every write, the write queue
lib/db.ts         row mappers (app object <-> table row), feature checks, mediaUrl
lib/pricing.ts    all money maths (per plate, packages, event charges, discount, GST)
lib/imports.ts    Excel/CSV import: all sheets, every list's columns and checks
lib/letterhead.ts the letterhead menu's data
scripts/          DevOps' migration and setup SQL: local-db-bootstrap, grants, smtp and gmail settings, data import/export
supabase/migrations/  0001 to 0029, the schema history (still the source of truth for tables and policies)
docs/import-examples/ example .xlsx files and a bilingual (English and Gujarati) import guide PDF for caterers
```

## How the code works

- **Data access:** the browser never talks to PostgreSQL. `supabase()` (`lib/supabase/client.ts`) returns a local client with the same `.from().select()...` and `.rpc()` shape as Supabase's; each call is POSTed to `/api/local/query` with the session token, and `executeQuery` (`lib/local/database.ts`) runs it through the `plan_authenticator` login inside a transaction that switches to the `authenticated` role (`anon` when signed out) and sets the user's id as `request.jwt.claim.sub`, so the old row-level security policies (`auth.uid()`) still apply. Server routes that must see across tenants use `adminPool` (`plan_admin`). When changing who can see what, check both the policies and the API route's own checks.
- **Sign-in:** `/api/local/auth/login` checks the bcrypt hash and returns `{ access_token, expires_at, user }`; the browser client keeps it in localStorage (`plan-a-track-session`). There are no auth cookies, so any plain `fetch` to a protected route must send `Authorization: Bearer <sessionToken()>` (from `lib/local/browser-client.ts`).
- **PDFs:** `/api/pdf` checks the token, opens the print page in headless Chrome with that session written to localStorage first, waits for `body[data-ready]`, and saves A4.
- **Files:** `uploadMedia` saves to `/api/local/storage/upload` under `<tenant id>/...`; `mediaUrl(path)` gives `/api/local/storage/public/media/<path>`. Files are served with a year-long cache, `nosniff` and a locked-down CSP (an SVG can never run script).
- **Writes:** screens never write core data directly. They call a store action, which updates state at once and saves in the background through the `write`/`background` queue in `lib/store.ts`.
- **New columns are switched on by a database check.** `lib/db.ts` has a `schema` object of feature flags (`services`, `referrals`, `subcategories`, `contacts`, `charges`, `coordinator`, ...). Each is set when the app first loads, by checking that the column exists. Row mappers send a new column only when its flag is on, so the app keeps working before a migration is run. The store exposes matching flags (`chargesReady`, `contactsReady`, ...) for screens to show "run the 00xx update" hints.
- **Adding a column:**
  1. Write the next migration file (`supabase/migrations/00NN_name.sql`, safe to run again).
  2. Add the flag and its check in `loadAll`.
  3. Gate the mapper on the flag.
  4. Test it on the local database, then run it on the server after a backup, as part of an approved deploy.
- **Events:** an order or quotation has `functions` (shown to users as services or events). Each one has:
  - a date, start and end time, session, food type ("Food Service Name"), guests and venue;
  - dishes (`itemIds`), with optional per-dish price overrides (`itemPrices`);
  - an optional package;
  - per-event `charges` (staff by role, cutlery by the piece, other).
- **Pricing** (`lib/pricing.ts`):
  - `priceFunction` gives one event's per-plate price, counters, charges and `eventTotal`.
  - `priceQuote` adds the events and whole-booking `extras`, then applies discount, referral credit and GST.
  - Invoices freeze these lines in `lib/billing.ts` `buildSnapshot`.
- **Categories** form a tree (`parentId`). `lib/categories.ts` keeps a module-level copy for `lineage`, `isWithin`, `treeOrder` and the other helpers. A dish fills the deepest matching package rule first.
- **Imports:** `readTable` in `lib/imports.ts` reads every sheet whose header row matches the template. Every list has a `ListSpec` (columns, duplicate check, build). Recipes have their own panel (`components/import/recipe-import.tsx`), which saves in batches.
- **Documents:** `components/sales/quote-document.tsx` draws the quotation, confirmation and menu card. Prices are grouped by date, then event, with a total per event. `lib/doc-i18n.ts` holds the document wording in three languages.

## What has been built

Seven main phases: sales, supply, staff, kitchen, operations, billing, and reports and platform. Then these additions, in order:
- **Calendar:** tithi and Indian festivals.
- **Catering services per event:** food type, session, start and end time.
- **Packages:**
  - courses written as "Starters 2";
  - extra lines (additions);
  - import by food type;
  - no prices shown while picking dishes.
- **Referral codes** with client credit, and per-booking dish price overrides.
- **Raw material quantities** editable per order.
- **Categories:**
  - sub-categories (Main course › Sabji › Paneer sabji) with a step-by-step picker;
  - delete with or without their dishes;
  - always A to Z at every level (`byName`, used by `roots` and `treeOrder` in `lib/categories.ts`); the Categories screen shows only top-level categories until one is opened with its arrow.
- **Fullscreen button** in the top bar.
- **Import:** example files with 5 sample rows each, a bilingual guide, and recipe import.
- **Decimal prices** (₹1.78) everywhere money is typed.
- **Client contact details:** email, alternate number and residential address on enquiries and bookings.
- **Event types:** each caterer's own list, set in Settings or by import.
- **Bookings with many services:**
  - a blank service name falls back to the food type's name or "Service N";
  - a late service moves to the next morning;
  - a service with no menu is flagged before saving.
- **Charges per event (0018):**
  - staff by role, priced from Settings → Service staff rates;
  - cutlery at its rent per piece;
  - other charges;
  - all editable per booking, and shown on the quotation, the WhatsApp text and the invoice.
- **Coordinator (0019):** typed name, phone and email; team members are suggested.
- **Optional menu price;** the labels "Food Service Name" and "Event Name".
- **Settings → Your data → Delete all data** (owner only, type DELETE): `app/api/reset-data` clears the business's records by `tenant_id`; the account, settings, team and numbering stay.
- **PDF downloads** (`components/documents/event-pdf.tsx`): a designed A4 quotation, confirmation or menu card, in full or one PDF per day (`?day=`), with page numbers. On the quotation page, the booking-done screen and Order → Documents.
- **Bills and work orders** (`components/documents/order-docs.tsx`): a per-plate bill and an itemised bill (plain bills, not tax invoices), and a work order PDF for each third-party agency order. Work orders never show the client; delivery is set an hour before the session.
- **The "Staff only" margin box** is removed from the quotation page.
- **Missing details first:** imported lists (cutlery, raw materials, dishes, vendors, workers, clients) show rows with no price, rate or phone first, with an amber tag, then A to Z (`missingFirst` in `lib/utils.ts`).
- **Raw materials in kg and litres only (0020):** g and ml are not offered; imports convert with `baseUnit` in `lib/recipe-import.ts` (500 g becomes 0.5 kg, rates x1000). Quantity columns hold 6 decimal places.
- **Interface polish:** the calendar shows the tithi left and the date right; every `Select` in `components/ui/input.tsx` is searchable (`creatable` lets a new value be typed: event type, staff role); times are picked as 12-hour with AM/PM (`TimeInput`); `components/shell/title-case.tsx` title-cases headings, buttons, labels, tabs and menus as they render (mark user text with `data-no-title-case`).
- **Sample photos (0021):** staff uniforms (the dress, not people), cutlery and decoration, by import ("Sample photos") or Settings. In Step 3 a staff or cutlery line shows the photo with the same name, and "Show photos to client" opens a full-screen gallery (`components/sales/sample-photos.tsx`). Each Step 3 event has a photo strip (Staff uniforms / Cutlery / Decoration) whose Add puts that line on the event; names match loosely (`sameThing`: "Waiters", "Dinner plate, steel"). Settings → Sample photos has Upload a photo (to the `media` bucket via `uploadMedia`, saved as its public URL); share-page links (OneDrive, Google Drive or Photos, WhatsApp) are refused because they open a page, not the image. Every new account starts with 13 free Wikimedia Commons photos (`lib/starter-photos.ts`, inserted at signup); an account without photos gets an "Add starter photos" button in Step 3 and Settings.
- **One booking flow:** booking mode (`app/booking`) is the only builder. It ends with Confirm booking or Save as quotation. Saved quotations are in Orders → Quotations (`components/sales/quotation-list.tsx`) with Approve, which converts to an order. Enquiry "Create quotation" and quotation Revise open `/booking?enquiry=` / `/booking?revise=`; the old `/quotations` and `/quotations/new` pages redirect. Quotation pages follow the Orders access.
- **Main course priced at booking (0022):** a category ticked "Main course, price at booking" (sub-categories follow, `pricedAtBooking` in `lib/categories.ts`) has dishes with no price. In Step 3 each event built dish by dish asks for its main course rate per plate (`EventFunction.mainRate`); `priceFunction` adds it to `perPlate` (not slab-discounted), so every document, bill and invoice carries it. A package event's price covers the main course. Saving or confirming is blocked until each rate is in. The menu import has a "Main course" Yes/No column.
- **Sub-events (0023):** each event type has sub-events (`event_types.sub_events`; Wedding: Haldi, Mehndi, Sangeet, Garba, Mandap Muhurat, Wedding Day, Reception), set in Settings → Event types or by the Event types import's "Sub events" column (a type already there gets the new ones added). The service card's Event Name is a searchable drop-down of the booking's event type's sub-events that also takes a typed name (`useSubEvents` in `lib/event-types.ts`). The food service never fills the event name; a blank one is saved as "Service N".
- **Booking start and end dates:** Step 1 asks for the event's start and end date (`QuoteDraft.startDate`/`endDate`, filled from an enquiry; not stored, a saved booking's span comes from its services). Service 1 takes the start date; a service dated outside them is flagged. A new service copies the previous one's event name (`nextService`).
- **Small quotation** (`components/documents/small-quote.tsx`, PDF kind `small`, from a quotation or an order): one plain table like a hand-made sheet. Each service by Food Service Name with pax, rate and total; a red line splits the rate (package or course by course, main course rate, less the guest-count discount); EXTRA CHARGES holds the event charges (staff with their times) and counters; then Food Cost, Extra Charges, Grand Total, Discount, Total; whole-booking extras come after the discount, then GST and the final total, the same as the full quotation.
- **Kitchen guests per dish (0024):** Order → Menu lists each event's dishes with the guests each is cooked for (`EventFunction.itemPax`, `function_items.prep_pax`; empty means the booked guests), with a "Set all" box per category (`components/supply/dish-guests.tsx`, `setOrderItemPax`). `dishGuests` in `lib/supply.ts` gives the count: raw material, agency work orders, dispatch and kitchen portions use it; the client's bill and cutlery keep the booked guests. A save updates draft agency orders (`syncOutsourceQty`); a sent one shows a warning on the Agencies tab.
- **Step 3 food prices** (`components/sales/food-prices.tsx`): every dish by day and event with its price for this booking. Built dish by dish, each top-level category is one block with its dishes listed under it and one price per plate that starts at their total; a typed price is kept in `EventFunction.categoryPrices` (`event_functions.category_prices`, 0025) and replaces the dishes' prices (`priceFunction` `parts`; no guest-count discount on it, like the main course rate). Counters keep their own price in `itemPrices`. A category named "Main course" is always the main course (`isMainCourse` in `lib/categories.ts`), ticked or not. The main course is one block with one price per plate for the whole of it (`mainRate`), its dishes listed by sub-category with no price of their own; with a package, the package is one block: its price per plate (editable, `EventFunction.packagePrice`, `event_functions.package_price`, 0024) covers every dish chosen inside it, listed without prices; dishes beyond the package each have a price box whose price is added to the package's (a main course dish starts empty for the price to be typed, others start at their menu price), and a line shows the package plus them per plate. Prices once added on top of package dishes (`priceFunction` `addOnIds`) still count, are named in the package block, and are cleared when the package price is changed. Changing the package drops its typed price.
- **Enquiries in booking mode:** Enquiries is no longer in the sidebar (`/enquiries` redirects). Booking mode's Step 1 has "Save as enquiry" (`components/sales/save-enquiry.tsx`): it asks for budget, food preference, source, assigned to, follow-up and notes, saves the client and services as an enquiry (a continued one is updated, not duplicated) and lands on Orders → Enquiries (`components/sales/enquiry-list.tsx`): open ones by default, "Show all" adds quoted, booked and lost; Continue booking opens `/booking?enquiry=`, plus Mark lost and Delete. Making a quotation or booking from it marks it quoted or booked. Every "New enquiry" button opens booking mode (`useOpenEnquiry`; the calendar passes `/booking?date=`).
- **Order costing** (`lib/costing.ts` `costOrder`, `components/billing/order-costing.tsx`): Order → Costing and Profit (owner and accountant, hidden when prices are hidden) and a "Costing sheet PDF" (kind `costing`, internal). Revenue is the bill before GST less credit notes; costs are raw material (recipes at the latest rate, per dish's kitchen guests), third-party food (the agency order's line, or the menu at the dish's agency rate before one is drafted), staff tasks, transport, cutlery hire and breakage, and expenses, also split by event. A box lists what is not counted yet (no recipe, no rate, no agency rate, no staff planned). Reports' profit and loss uses the same `costOrder`.
- **Paged loading** (`lib/paged.ts` `selectAll`): the database returns at most 1,000 rows a request, so every loader reads page by page, ordered by the table's key (two-column keys and `onsite` listed there). A new table without an `id` column must be added to that list.
- **Client accounts from their sheets:** a caterer's own sheets are imported with `brag-output/work/shyam/build.py` (sheets to a plan, plus a report of gaps) and `load.mjs` (signs up through the app, replaces the starter menu, inserts the rest); always load a `qa-*` test account first. The client's sheet folder is git-ignored (`/shyam caterars/`).
- **A to Z everywhere:** dishes and packages are kept sorted in the store (`byName`), booking Step 2 sorts dishes A to Z by default (Most popular one tap away), and the event type, sub-event, food service and staff role dropdowns are sorted in their hooks. Supply lists stay "missing details first", then A to Z.
- **Booking Step 2 plate summary:** everything but the buttons scrolls, so a package with many choices or inclusions can never push "Extras and total" out of view; a chosen package has a Remove package button (the dishes stay, each at its own price).
- **Recipes page (0026):** `/recipes` (sidebar after Purchase and Stock; follows the purchase module in plans and role settings, `follows` in `lib/nav.ts`) lists every recipe: those in `recipe_book` and those written straight on a dish (`fromDish`). Expanding one shows each raw material with quantity, rate and amount, total and per plate (`summarise` in `lib/recipe-book.ts`). Lines keep the sheet's name, quantity and unit and are matched to the inventory when shown; one not in it is "Not included" with an Include dialog (name and rate required) that adds the raw material and completes every recipe using it (`applyBookAll`). A recipe upload saves every dish in the sheet to `recipe_book`, on the menu or not; a book recipe linked to a dish (`item_id`, one per dish) becomes its `recipe_lines` only once complete (`applyBook`). Link from the recipe's "Dish on the menu" drop-down or from the dish's details ("Use a recipe from the Recipes page"). Undo of an upload removes the book recipes it added and restores those it replaced.
- **Re-uploading a list updates it:** a row whose name (phone for clients) is already in the account takes the sheet's values; a blank cell keeps what is there (`diff` on each `ListSpec`, `changeSet` in `lib/imports.ts`). The Import screen shows each change before saving ("Last rate: ₹100 per l → ₹90 per l"); unchanged rows are skipped. Raw materials keep their unit (the sheet's g or ml is converted; a unit that does not convert is an error), a stock count becomes a stock-take adjustment, and new rates re-cost the dishes using them (`recostDishes`). Package choices are replaced whole. Undo puts the old values back (`_updates` in the import record). Event types and sample photos keep their own merge rules.
- **Change menu on a confirmed order:** Order → Menu has Change menu on each event (`components/sales/change-menu.tsx`, `setOrderMenu`): add or remove dishes, with the price change shown, the main course rate asked for when one is now needed, and a change-log entry. Draft agency orders drop removed dishes and take added ones of their agency (`syncOutsourceQty`); a sent one or a tax invoice is warned about.
- **Extra services from vendors (0027 for the price list):** every Step 3 line (staff, cutlery, water, decoration) has "Supplied by" under it (`components/sales/vendor-picker.tsx`): in-house, or a vendor (`EventCharge.vendorId`, kept in `event_functions.charges`, no migration). Only the vendor is picked: the booking's qty and rate are the client's, and what the vendor is paid comes from their price list (`vendorPrice`), shown only on their work order and in costing; a line not on their list says "as agreed". Vendors are listed with those whose price list has the item first, then the usual type for the line (`rankVendors` in `lib/vendor-services.ts`). Order → Agencies has "Extra services and their vendors" (`components/supply/service-vendors.tsx`, `setChargeVendor`) to assign or change them after confirming. Each vendor on each event gets a work order (`serviceWorkOrders`, numbered `<order>/S1`), a PDF of kind `service` (`?vendor=`, `ServiceWorkOrderDoc`) listed on Agencies and Documents; costing counts it under Third-party food and services. The vendor price list (`vendor_items`, 0027): the "Vendor price list" import (Vendor, Item, Unit, Rate; re-uploading updates rates) and a Price list tab on each vendor; the matching item's price goes on the vendor's work order. Centred dialogs (`Modal`) now cap at the screen height and scroll inside, title and buttons always in view.
- **One price for a category (0028):** a category or sub-category can have one price for every dish inside (`MenuCategory.price`, `menu_categories.price`), per dish or per set of any size (`priceSet`, typed as text so it can be cleared: "2 for ₹130", "4 for ₹500"; 1 or 2 picked on an event cost ₹130 a plate, 3 or 4 cost ₹260). The nearest priced category wins (`pricedBy` in `lib/categories.ts`); not offered for the main course. Every price of a dish on an event goes through `menuPrices`/`eventPrice` in `lib/pricing.ts` (used by `priceFunction`, Step 3 food prices, the bills, the small quotation, prices beyond a package and the order's price change). Dishes inside show the category's price on the menu (`syncCategoryPrices` writes it, a set's share per dish), their own price box is locked, and new or uploaded dishes take it.
- **Cost Calculator (0028 to save):** `/calculator` (sidebar after Orders, follows the orders module) lists saved calculations (`estimates` table, `lib/estimates.ts`). `/estimate` is a full-screen editor like booking mode without the client: Events and guests (`DetailsForm noClient`), Menu (`MenuSelector`), Extras (`SummaryForm`), Calculation (the bill and `CostingTab estimate` on the draft as an order, `asOrder`; in-house staff at the role's usual pay, `staffPay`). Save keeps it; "Make a booking from this" / "Book it" opens `/booking?estimate=` with its events, menu and extras (fresh ids), client still to add.
- **Package suggestions on the public menu (0029):** `packages.public_suggestions` (ordered dish ids, `MenuPackage.publicSuggestions`) is set on the Public menu page → Package suggestions (`components/settings/package-suggestions.tsx`: pick a package, filter by its course, add, reorder, remove). Ideas only: bookings and prices ignore it. `public_catalogue` now sends each package's id, courses (`choices`), extra lines and active suggested dishes; on the public menu a package opens a sheet (`PackageSheet` in `components/public/menu-view.tsx`) with what it covers and the suggestions with photos, grouped under the course each fills.
- **Shyam Caterers dish photos:** `brag-output/work/shyam/dish-photos.mjs` matches the owner's photo folders (`/shyam caterars/Gujarati Menu`, `Mango Ras Menu`) to dishes by name or sound, with hand-checked exceptions, resizes them and sets `photo_paths` (dry run without `--apply`).
- **Fonts ship with the app:** Inter, Plus Jakarta Sans, Noto Sans Devanagari and Gujarati, and Tinos (the small quotation) are in `app/fonts` and loaded with `next/font/local` (`app/layout.tsx`, `components/documents/small-quote.tsx`). `next/font/google` broke builds on Vercel with a restored build cache ("next/font/google queries have exactly one entry"), so do not go back to it; `brag-output/work/fetch-fonts.mjs` downloads the files again if a weight or script is added.
- **Public menu page:** `/public-menu` in the sidebar after Menu (owner; follows the menu module) holds the public menu's link, QR code and package suggestions (`PublicMenuForm`); it is no longer a Settings tab.
- **Booking Step 2 sticky bar:** search, filters and category tabs are one sticky bar (`barRef` in `components/menu/menu-selector.tsx`, its height measured), so they stay in view while dishes scroll; jumping to a category and typing a search scroll to just under it.
- **Dates:** `isoDate` always writes a four-digit year and `parseDate` keeps years below 100, so a year half typed in (0202 on the way to 2026) cannot freeze the festival code; `realDate` refuses such a year on save.

- **Menu on the letterhead** (no migration: `tenants.doc_settings.letterhead`, `Letterhead` in `lib/types.ts`): Settings → Documents → Letterhead for menus (`components/settings/letterhead-form.tsx`) picks one of two styles. "Designed letterhead" follows the Shyam spec (maroon #2E000F and gold #E3CD7E by default, Cormorant Garamond and Jost in `app/fonts`): a booking cover, then menu pages with the logo header, double rule, faint watermark (the mark alone) and footer band, ending with the thank-you and signature. "Your own design" takes a PDF, PNG or JPG letterhead (Word files are refused with "save as PDF"; a PDF's page 2, if any, is used for the later pages) and the top, bottom and side space in mm. The print kind `letterhead` (`components/documents/letterhead-menu.tsx`, data from `letterheadBooking` in `lib/letterhead.ts`) measures every row once the fonts load and fills A4 pages without splitting a category; one event per section, a category with sub-categories gives a row to each, the next level as italic sub-headings. For an uploaded design the page is transparent and `/api/pdf` lays it over the design with `pdf-lib` (`onLetterhead`; only files in the app's own storage are fetched). Downloads: Order → Documents → Letterhead menu (all events or one, `?event=`), Settings' sample menu and blank letterhead (`?mode=sample|blank` with the account's id). File name `{Brand}_{Party}_{Function}_{DD-MonYYYY}.pdf`. Shyam's logo and mark SVGs were cut from their Zeppelin sample PDF and stored in their `media` folder; their earlier doc_settings is in `brag-output/work/letterhead/shyam-doc-settings-original.json`.
- **Moved to plannertech.in (DevOps, 18 to 24 Nov 2026):** off Vercel and Supabase onto the DigitalOcean droplet: PostgreSQL 16 with the same schema and row-level security (`scripts/local-db-bootstrap.sql` adds the `auth` and `storage` schemas, `auth.uid()` and the `anon`/`authenticated` roles), the local query API (`lib/local`), sign-in with bcrypt and jose, file storage on disk, and every account and file copied across (`scripts/export-cloud-data.mjs`, `import-local-data.mjs`). Users were given temporary passwords on the move.
- **Password reset and magic links by email:** "Forgot password" on the login page; reset links last 15 minutes and die after a password change (`app/(auth)/reset-password`, `/api/local/auth/forgot-password`, `reset-password`, `magic`). Mail goes by Resend (`RESEND_API_KEY`), SMTP or the Gmail API, set in `/admin` (`auth.smtp_settings`, `scripts/local-smtp-settings.sql`, `local-gmail-api.sql`; secrets encrypted with `LOCAL_AUTH_SECRET`).
- **Privacy and Terms pages** (`app/(policies)`: `/privacy`, `/terms`).
- **Platform admin** (`/admin`, `app/api/admin`): tenants (status, plan, trial, payments, delete, sign in as), plans, support replies, announcements, changelog, and the email setup above.
- **Fixes for the new setup (30 Nov 2026):** PDF downloads were refused ("Sign in first") because `/api/pdf` still looked for Supabase cookies: the Download button now sends the session token and the route hands that session to its built-in browser; the server also needs a Chrome (`CHROME_PATH`). SVG uploads (Shyam's letterhead logo and mark) were served as JPEG and showed broken: now `image/svg+xml` with a script-proof CSP, and `mediaUrl` tags SVG addresses (`?v=2`) so cached copies are fetched again.
- **Client changes of 30 Nov 2026 (0030):**
  - Letterhead menu: page 1 is only the client and catering services (designed cover, or a `details` page on an uploaded design); the menus start on page 2. Contact person adds `Coordinator: name · phone` (`coordinatorOf`).
  - Several uploaded designs (`Letterhead.designs`, `designId` default; an older single upload is read as a list of one by `designsOf`). `letterheadFor(lh, choice)` flattens the chosen one for printing; Order → Documents has a "Print on" picker and `/api/pdf` takes `design=` (`designed` or a design id). A design with `details` is blank paper: logo, name, tagline, phones and email print at the top of its space and the address at the foot (`PrintedHeader`/`PrintedFooter`).
  - Swaminarayan food: `EventFunction.swaminarayanPct` (`event_functions.swaminarayan_pct`), typed in Step 2 (`SwaminarayanField`), shown in Step 3, the order, quotation/confirmation/menu PDFs, the letterhead menu, Order → Menu and the kitchen (`swaminarayanText` in `lib/services.ts`).
  - Cost Calculator: `optIn` roles in `lib/nav.ts` (`roleHas`): sales and operations get it only when the owner ticks it; it no longer follows the Orders tick for them. `/estimate` checks access itself.
  - Step 3: the staff drop-down lists only `StaffRate`s not `hidden` (Settings → Service staff rates → Show in bookings); built-in roles only until rates exist; a Decoration button. Photos are one section at the bottom of Step 3 (`BookingPhotos`) and only when `docs.bookingPhotos` is on (Settings → Sample photos; off by default).
  - Recipes: `RateCell` sets or changes a raw material's rate in place (saves the ingredient, which re-costs dishes).
  - Cutlery: `Asset.photoPath` (`assets.photo_path`) with upload in the item sheet; `AssetThumb` in the list, challans and Step 3.
  - Show password: `PasswordInput` (eye button) in `components/ui/input.tsx`, on sign in, sign up and reset password.
- **One dish in many categories (0031):** `MenuItem.alsoIn` (`menu_items.also_in`, [{categoryId, price?}]) lists categories a dish is also shown in besides its home `categoryId`; a price there overrides the dish's own. Each dish picked for an event remembers where it was picked (`EventFunction.itemCats`, `function_items.category_id`). Helpers in `lib/categories.ts`: `homesOf`, `inCategory`, `placeItems` (the event's dishes as placed: that category and its price). `menuPrices`/`priceFunction` and every event view (quotation, event PDF, letterhead, small quotation, bills, Step 3 food prices, change menu, kitchen, Order → Menu, name plates, onsite) go through `placeItems`, so a dish prints and is priced where it was picked. Step 2 shows a dish in every section it is in (`inSection`) and `toggle(id, at)` records the category. Dish editor: "Also shown in" (`AlsoIn` in `item-sheet.tsx`). Food types tick categories at any level (`offered`; editor opens a category to tick parts of it). The public menu shows a dish under each of its categories (`public_catalogue` sends `also`). Shyam's data: `tools/shyam-menu/merge-copies.cjs` (merge same-name copies into one dish, fruits and flavours kept apart) and `load-menu.cjs --exact-food-types` (food types from the sheet's Title column at counter level).
  - The local query layer caches table columns per server process: run a migration **before** (re)starting the app, or new columns are refused with 400.
- **Update bar:** `/api/version` returns the running build's id; `components/shell/update-bar.tsx` checks it every 5 minutes and when the tab is focused, and shows "A new update is ready · Update now" (reload) after a deploy. The menu import's Template button downloads the example rows (`ListSpec.examples`).
- **Menu upload into an empty menu (15 Dec 2026 fix):** the upload's new categories all carry `priced_at_booking` (false unless the sheet marks Main course); a multi-row insert in `lib/local/database.ts` now sends `default` for a column a row leaves out (it sent null, which broke not-null columns), and `lib/local/browser-client.ts` shows a database error's message instead of `[object Object]`.
- **Delete order / quotation** (no migration): the owner deletes a booking that is not needed from the Orders table (row ⋯ → Delete order; a Delete button under each card on phones) or the order page (`DeleteOrderDialog` in `components/sales/delete-order.tsx`, `deleteOrder` in `lib/store.ts`). It deletes the payments and proforma invoices first (the database restricts those), then the order (events, menu, agency orders, staff, cutlery and event-day rows cascade; purchase, stock and expenses keep the row without the link), and optionally the quotation it came from, every version. Refused, also by a database check before anything is deleted, while a tax invoice or credit note exists: cancel instead. With money received, DELETE must be typed. Owner and sales delete quotations from Quotations (`deleteQuotation`, by `group_id`). The activity log trigger records each delete.
- **Menu PDF order (0032):** caterers keep named orders ("Simple: Sweet → Indian bread → Sabji", "Gala dinner: Soup → Live counter → Sweets") in Settings → Menu PDF order (`components/settings/menu-order-form.tsx`; also an optional step in `/setup`). Orders live in `doc_settings.menuOrders` (`MenuOrder`: every category id first to last, any level) with `menuOrderId` the default; a food type links one (`FoodType.menuOrderId`, in `tenants.food_types`). Each category keeps its dish order (`MenuCategory.dishOrder`, `menu_categories.dish_order`), the same in every named order. An event prints in its own pick (`EventFunction.menuOrderId`, `event_functions.menu_order_id`; Step 2 "Menu PDF order" next to Swaminarayan food, Order → Documents for confirmed bookings, `setEventMenuOrder`), else its food type's, else the default, else A to Z (`orderFor`, `sequence` in `lib/menu-order.ts`). Used by the event PDF, the quotation document, the letterhead menu and the small quotation's course-by-course rate line.

- **Delete vendor** (no migration): owners delete a vendor added twice or by mistake from the Vendors page (bin on each card, or Delete vendor in the vendor's sheet; `DeleteVendorDialog` in `components/supply/delete-vendor.tsx`, `deleteVendor` in `lib/supply-store.ts`). It is refused while bills, payments, purchase or agency orders, contractor payments, a pending balance or a booking's service line point at them (`vendorLinks` in `lib/vendor-links.ts`); the store asks the database again before deleting, since `vendor_bills` and `vendor_payments` would cascade. Rates and the price list go with them; dishes, workers and vehicles keep the row without the link. The dialog points out a near-identical name ("Dilip Khamn" / "Dilip Khaman").
- **Kitchen and Event Day show tentative bookings** (tagged Tentative; `onDuty` in `components/shared/event-days.tsx`), and an empty day lists the next days with functions as chips (`NextEventDays`). Before, both screens left out tentative bookings, so an account with only tentative ones saw nothing.
- **Cutlery rule "For every so many guests" (0033):** `RuleBasis` `per_guests` with `Asset.ruleGuests` (`assets.rule_guests`; the `rule_basis` check now allows it; flag `schema.guestSlabs` / `guestSlabsReady`). Need = ceil(guests / slab) x quantity per slab (`guestSlabs` in `lib/supply.ts`): 1 chamchi stand per 150 guests gives 1 up to 150, 2 for 151 to 300.

## Rules for working on it

- **Secrets:** never commit `.env*` or `docs/private/`. Server logins and the root password are never written into the repo, memory or notes. Production settings stay in `shared/.env.production` on the server.
- **Deploys:** ask the owner before every deploy, and before any change on the server (packages, nginx, systemd, database). Back up the database first, deploy as a new release, keep the previous one for rollback.
- **Testing:**
  - Test on the local copy (local PostgreSQL loaded from a live dump), never against the live database.
  - In a real browser, with throwaway `qa-*@example.com` accounts on the local copy where possible; delete them afterwards.
  - Never change real customers' data on the live site unless the owner asks for that change.
  - Do not delete the demo accounts.
- **Git:** commit or push only when the owner asks, to https://github.com/MirageTHE69/plan-a-track-2.0. Commit messages end with a `Co-Authored-By` line. `uploads/` is customer media and stays out of git.
- **Migrations:** test them on the local database first; run them on the server only in an approved deploy, after a backup. Never assume a new column exists; gate it on its `schema` flag.
- **Code style:** match the code around it. Plain-English UI text, short comments that say why, and `cn()` for class names.
- **Imports:** an upload must never drop rows silently. Every row either saves or appears with its reason.
- **After any change,** run `tsc --noEmit` and lint the changed files with Node 22, rebuild, and test the screen in the browser.

## Known follow-ups

- Install a headless Chrome on the server and set `CHROME_PATH` (part of the first deploy from this repo); until then live PDFs cannot be made.
- `shared/migrated-user-passwords.json` on the server lists every migrated user's temporary password in plain text: delete it once users have reset their passwords.
- Use an SSH key for the server instead of the root password, and change the password that was shared in chat.
- Event charges can be edited only on the quotation (revise it), not on a confirmed order yet.
- The staff-only margin figure does not count staff wages behind the staff charges.
- Razorpay payments are switched off.
- `next.config.ts` still lists Supabase image hosts; harmless, remove when convenient.
