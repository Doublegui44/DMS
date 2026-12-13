# DMS Simulator

Web simulator of a French multi-site car dealer group's Dealer Management System: new and used car sales, workshop, parts, accounting and admin. Built for demos, training and workflow testing. Architecture and decisions are in [`docs/`](docs/ARCHITECTURE.md); working notes for contributors are in [`CLAUDE.md`](CLAUDE.md). For customer success managers, a playbook describes the ideal customer, the ten personas who use the DMS and the outcomes each one gets from it, in [French](docs/csm/fr/README.md) and [English](docs/csm/en/README.md).

## Run locally

Needs Node 24 and PostgreSQL 17.

```bash
cp .env.example .env          # set DATABASE_URL to your local dms_dev database
npm ci
npm run db:reset              # migrate and seed six months of history (~200 s)
npm run dev                   # http://localhost:3000
```

With `DEMO_MODE=true` the login page offers one-click sign-in for every role. All demo users' password is `demo1234`.

## Desktop app (Mac and Windows)

The desktop app is the same simulator with its own database, so nothing else needs installing and it works offline. Each person gets a private copy of the demo: what they do, and the simulations they run, stay on their computer.

**Download** the installer from the [Releases page](https://github.com/Doublegui44/DMS/releases): `…-mac-arm64.dmg` for Apple Silicon Macs (M1 and later), `…-mac-x64.dmg` for Intel Macs, `…-win-x64.exe` for Windows. Each is about 175–215 MB. The Mac app needs macOS 13 or later; the Windows app, Windows 10 or 11 (64-bit).

**First launch.** The installers are not signed, so the system asks once whether to trust them:
- **macOS:** open the `.dmg`, drag **DMS Simulator** to Applications and open it. macOS says it cannot check the app: click **Done**, then open **System Settings → Privacy & Security**, scroll down to the message about DMS Simulator and click **Open Anyway**.
- **Windows:** run the installer. When Windows says it protected your PC, click **More info → Run anyway**.

The first start loads the demo data in a few seconds, then shows the sign-in page with one-click users, as in the demo script below. Later starts take a second or two and keep everything done before.

The **Demo** menu holds:
- **Reset demo…** goes back to the demo data the app shipped with, in a few seconds.
- **Reseed at today's date…** generates six months of history ending today, in 3–5 minutes. The dealer is closed on Sundays, so on a Sunday the history ends on Saturday.
- **Open data folder** and **Open logs**, which help when something goes wrong. The data lives in `~/Library/Application Support/DMS Simulator` on macOS and in `%APPDATA%\DMS Simulator` on Windows; uninstalling the app leaves it there.

To build the Mac installer yourself (needs `pg_dump` 17, for example from Homebrew's `postgresql@17`):

```bash
cd desktop && npm ci
npm run build:dump            # seed a throwaway database, write the demo data (~4 min)
npm run build:server          # Next.js standalone server
npm run dist:mac              # release/DMS-Simulator-<version>-mac-<arch>.dmg
npm run test:smoke            # launches the built app: start, sign-in, PDF, simulation, reset, reseed
```

Pushing a version tag (`git tag v0.3.0 && git push origin v0.3.0`) builds and smoke-tests the three installers on GitHub Actions and drafts a Release with them and a one-line note. Replace the note with the release's own notes (v0.2.0's are a model), then publish the draft to make the installers downloadable.

## Demo script (about 30 minutes)

Every step below changes stock, invoices, journal entries and KPIs in the same transaction: the point of the demo is to follow one action into the books.

### 0. Start from a clean database

In the desktop app, use **Demo → Reset demo…** (or **Reseed at today's date…**) instead, and skip to the next paragraph. From a clone of the repository:

```bash
npm run db:reset              # six months of history up to today (Saturday, on a Sunday); earlier months locked, the last finished one left open
npm run dev
```

Open http://localhost:3000. With `DEMO_MODE=true`, the login page lists every demo user by role and site: click one to sign in (the emails below are the same users, password `demo1234`), and use **Switch user (demo)** in the top bar to change role without signing out. The language selector next to it switches the whole app between English and French.

The group has three sites (Nantes, Rennes, Angers) and two brands. Site-scoped users see only their site; the dealer principal, the accountant and the admin pick a site, or all sites, in the top bar.

### 1. The group at a glance — dealer principal

Sign in as `dealer.principal@dms.test`. The **Dashboard** shows the month's sales, gross margin per department (VN, VO, workshop, parts), stock value and ageing, and what waits for approval. Every figure there comes from the same queries as the reports, so it never disagrees with them.

### 2. A new-car sale with a trade-in — salesperson, then sales manager

1. Sign in as `salesperson1.nantes@dms.test`. Open **Customers**, pick a private customer, then **New lead** (interest VN) and **New quote**.
2. In the quote builder, pick a car in stock. Tick the trade-in, fill in the customer's old car (make, model, first registration, mileage) and click **Market price**: the simulated market feed returns comparable listings and a trade value; **Use as market value** copies it into the quote. The summary on the right updates as you type.
3. Give a discount above 5 % of the list price: the quote now needs the sales manager's approval, and the button becomes **Save and ask for approval**.
4. Switch to `sales.manager.nantes@dms.test`, open its card on the **Pipeline** board (badge *Waiting for approval*; the dashboard counts the discounts to approve) and **Approve** it: it is sent to the customer. Then **Customer signs the order**: the car comes off sale, the trade-in enters used-car stock and the lead is won, in one transaction.
5. On the order: **Invoice**, **Record payment**, then **Hand over the vehicle**. The order shows its four steps done.
6. Switch to `accountant@dms.test` and open **Journal entries**, searching for the invoice number: the sale, its cost of sale (new-car stock out at cost), the trade-in purchase and the receipts are all there.

**The used-car website.** Still as the sales manager, open **Website**: the group's site as a buyer sees it, every used car on sale at the three dealerships, live from the stock, with *New arrival*, *Price drop*, a monthly payment example and a market price indicator. Open an advert, then **Open in the DMS**: on the VO page, cut the price, go back to the advert, and the old price is struck through. Send a **Test drive** request with a new email: the confirmation names the salesperson the CRM chose, and **Open lead … in the DMS** shows a *Web* lead with the enquiry and the car; **New quote** starts on that car. **Sell your car** values a car from market prices; sent with *Just sell it*, it goes to the sales manager, whose lead shows the car and the estimate, and **Buy this car** opens the used-car purchase already filled in.

Also in sales: **VN stock** and the **OEM portal** (factory orders as the manufacturer sees them; it can ship a built car or push a promised date back), **VO stock** with reconditioning costs, and the **Police register** of used cars bought and sold.

### 3. A workshop visit — service advisor, technician

1. Sign in as `service.advisor.nantes@dms.test`. In the **Planner**, book an appointment for a customer's car, then **Check in** on the day: mileage, damages, the customer's request.
2. On the repair order, add labour from the catalogue and parts from stock. A job can have its own payer: customer, insurer, warranty (the manufacturer) or internal.
3. Switch to `technician1.nantes@dms.test`: in **Clocking**, **Clock on** the job and **Clock off** when the work is finished, then mark it **Job done** on the repair order.
4. Back as the advisor: **Invoice** (one invoice per payer, a warranty claim for warranty jobs), **Record payment** and **Hand over car**. Parts left stock at their weighted average cost (PMP); **Productivity** shows clocked against billed hours per technician.

### 4. Parts — parts manager

Sign in as `parts.manager.nantes@dms.test`. **Purchasing** shows **Suggestions** for every part below its minimum, up to its maximum; order, receive (the PMP is recalculated) and match the supplier invoice (a price difference beyond the tolerance waits for validation). **Counter sales** sells parts to trade and retail customers at their discount class.

### 5. Let a week go by — admin

Sign in as `admin@dms.test` and open **Simulation**. Run 7 days for all sites: each site's staff create leads, quotes, sales, appointments, repair orders, parts orders and payments, and the business date moves forward day by day. The run ends with its counts and two checks that must always hold: the journal balances and the stock accounts equal the stock sub-ledgers. The dashboards and reports now include the new week.

The same runner exists on the command line: `npm run simulate -- --days 7`.

To watch it happen, open **Miniature** in a second tab first and click **Live**: the site's staff, as little figures, act out each command as the runner writes it (customers walk in, cars drive to the bays, the parts van unloads), and the counters under the model add up cars sold, repair orders invoiced, parts sold, cash in and journal entries. Click **Skip to now** when a busy day queues up.

### 6. Month-end close — accountant

Sign in as `accountant@dms.test`. **Reports** holds the P&L by department, the VAT return, receivables and payables ageing, stock value and the FEC export. In **Periods**, the last finished month is still open; its close checklist checks that earlier months are locked, the month has ended, no invoice is left in draft and the trial balance balances. **Lock period**: from then on nothing can be posted into that month, corrections go through reversals and credit notes. Locking December also closes the fiscal year: its checklist shows the result, each site's income and expense accounts are carried to the result account (120000, or 129000 for a loss), and the next year's FEC opens with the balances brought forward. Reopening December reverses that close.

Every invoice, order form, repair order and warranty claim also prints as a PDF from its page.

### Training new hires

**Training** in the menu (or the **Start your training** card on the dashboard) teaches the car business by doing each job's real work. A new hire gives a first name, the job they are joining and a site, then follows **Discover the dealership** and their job's track: salesperson, sales manager, service advisor, technician, service manager, parts advisor, parts manager, accountant or dealer principal. A manager's track comes after the tracks of the people they manage (a sales manager also gets the salesperson's), and every track stays open to everyone. Each mission creates the records it starts from (a customer and their car, a colleague's quote waiting for approval, a car the factory has built, a warranty claim with the manufacturer, a part to reorder, an unpaid company invoice), and a panel beside the screens explains why each step matters, outlines what to click, and ticks the step when the DMS records the action. **Behind the scenes** then shows what the action did: the invoice, the journal entries, the stock movements. When a step is another job's (a manager approving a discount, the technician's work), **Ask …** has that colleague do it. A short quiz closes each mission; **Glossary** explains the dealer's vocabulary.

A quick demo: sign in as `sales.manager.nantes@dms.test`, open **Training**, choose *Sales manager* and start **Protect the margin**. A salesperson's quote at 8 % off waits for you: find it on the Pipeline, read its margin in the dealer view, then approve it; the step ticks and **Behind the scenes** shows what the approval changed. Missions run on the shared demo data, so a simulation run moves the trainees' business date too: `/admin/simulation` says when missions are in progress.

### Miniature dealership

**Miniature** in the menu shows the active site as a white architect's model. Every member of staff is a figure, and every command recorded in the DMS becomes a short scene, played in colour while the rest of the model stays white: the advisor checks a car in and it drives to a free bay, the technician walks to it when clocking on, the parts counter hands over a box, the accountant files a payment. **Replay a day** plays any past business day from 08:00 to 19:00 (1× to 60×, with a scrubber); **Live** acts out what anyone does in the DMS from now on. The list beside the model links each scene to its record, and **Behind the scenes** shows what that command wrote: entries, invoices, stock movements.

### Reset

`npm run db:reset` returns to the seeded state at today's date. In the desktop app, **Demo → Reset demo…** or **Reseed at today's date…**.
