# DMS Simulator — Architecture

> Status: **current as of Phase 14** (2026-12-06). This describes the system as built. Why each choice was made is in [DECISIONS.md](DECISIONS.md) (D-numbers below); what was built when is in [ROADMAP.md](ROADMAP.md). [../CLAUDE.md](../CLAUDE.md) is the working summary for contributors and agents: commands, conventions and the same big picture in short.

## 1. Purpose and guiding principles

A web DMS simulator for a French multi-site, multi-brand dealer group: VN/VO sales, workshop, parts, accounting, admin. Used for demos, for training new hires, and for testing workflows. It also ships as an offline desktop app.

1. **Every operational action has its downstream effects.** A sale changes stock, issues an invoice, posts journal entries and moves KPIs, all in **one database transaction**.
2. **One service layer, many callers.** Server actions, route handlers, the seed, the scenario runner, training scripts and the tests all call the same services. Nothing writes business tables directly.
3. **Pure domain functions for every calculation** (pricing, VAT, margin, PMP, labour time, journal entries, year-end close, training progress, miniature scenes). They take plain values and return plain values, so they are unit-tested without a database.
4. **Nothing country-specific is hard-coded.** VAT rates, the chart of accounts, posting account mappings, document number formats and legal mentions come from settings tables.
5. **Time comes from the business clock**, never from `new Date()` in business code (lint-enforced). This is what lets the simulator advance day by day, and lets the seed start on any date (`SEED_TODAY`, D-094).

## 2. Tech stack

| Concern | Choice |
|---|---|
| Runtime | Node 24, npm |
| App | Next.js 15.5 (App Router, React 19, Server Components + Server Actions), TypeScript `strict` |
| UI | Tailwind CSS v4, shadcn/ui (radix-nova), lucide icons, TanStack Table 8, Recharts 3 (charts, D-068) |
| Forms | Server actions fed by plain forms (`ActionForm`, `ActionButton`); no client form library |
| Validation | Zod 3, inside the services (`parseInput`), so every caller gets the same checks |
| DB | PostgreSQL 17 (local Homebrew) via Prisma 6; triggers guard the ledger (D-020) |
| Auth | Auth.js v5 beta: credentials (bcrypt) and, in demo mode, one-click sign-in by email |
| i18n | next-intl, locale from the `dms_locale` cookie (no URL prefix): `messages/{en,fr}.json`, server messages through `messages/server/fr.json` (D-081, D-082) |
| PDF | `@react-pdf/renderer`, server only, served by `GET /api/pdf/<doc>/<id>` (D-069) |
| Seed / simulation data | `@faker-js/faker` (fr), deterministic seeds |
| Money | integer cents + `lib/money.ts` (no floats); `decimal.js` for parts quantities and PMP |
| Tests | Vitest (unit + integration against `dms_test`), Playwright (e2e on a production build, D-076; Electron smoke tests for the desktop app) |
| Desktop | Electron + electron-builder, embedded Postgres 17, Next.js standalone server (D-087) |
| CI | GitHub Actions: `ci.yml` (typecheck, lint, Vitest, desktop typecheck, Playwright), `calendar.yml` (weekly e2e on edge dates, D-094), `desktop.yml` (installers on a `v*` tag) |

Majors are pinned on purpose (D-014); upgrades are separate tasks (see [TECH_DEBT.md](TECH_DEBT.md), item 11).

## 3. High-level architecture

```mermaid
flowchart LR
  subgraph Callers
    PAGES[Pages<br/>Server Components]
    SA[Server actions]
    API[Route handlers<br/>PDF · CSV · FEC]
    CLI[CLI: seed, reset, simulate]
    DESK[Desktop app<br/>Electron]
  end
  subgraph Bridge["src/lib/session.ts"]
    Q["query(fn)"]
    C["command(fn) · longCommand(fn)"]
  end
  subgraph Services["Service layer (src/modules)"]
    CTX[ServiceContext<br/>actor · site · businessDate · tx · emit · audit]
    CORE[core]
    ADMIN[admin]
    SALES[sales]
    WS[workshop]
    PARTS[parts]
    ACC[accounting]
    REP[reports<br/>read-only]
    SIM[simulation]
    TRN[training]
    MIN[miniature<br/>read-only]
  end
  DB[(PostgreSQL<br/>+ ledger triggers)]
  PAGES --> Q
  SA --> C
  API --> Q
  CLI --> CTX
  DESK -->|serves the same app| PAGES
  Q & C --> CTX
  CTX --> CORE & ADMIN & SALES & WS & PARTS & ACC & SIM & TRN
  SALES & WS & PARTS -->|createAndIssueInvoice, recordPayment, postEntry| ACC
  WS -->|issue parts| PARTS
  WS -->|capitaliseRepairOrder| SALES
  SIM -->|acts as each site's staff| SALES & WS & PARTS & ACC
  TRN -->|setups and colleague steps| SALES & WS & PARTS & ACC
  REP --> ACC & SALES & WS & PARTS
  CORE & ADMIN & SALES & WS & PARTS & ACC & REP & SIM & TRN & MIN --> DB
```

### 3.1 Request lifecycle

**Reads.** A page calls `query(fn, permission?)`. `getRequestContext()` (cached per request) reads the Auth.js session, loads the `Actor` (roles → `PermissionSet`) and the active site from the `dms_site` cookie. A `ForbiddenError` redirects to `/forbidden`; a `NotFoundError` renders `(app)/not-found.tsx`. Query functions (`modules/*/queries`) scope rows to the actor's sites with `siteScopeWhere`.

**Mutations.** A server action turns `FormData` into an object and calls `command(fn, permission?)`, which:
1. runs `runCommand({ actor, siteId, permission?, businessDate? }, fn)`: one Prisma interactive transaction, `ctx.businessDate` read from `BusinessClock`;
2. inside it, the service validates with `parseInput(schema, input)`, checks `ctx.require("module.resource", action, siteId)`, writes rows, calls pure domain functions, `ctx.audit(…)` and `ctx.emit(…)`;
3. `ctx.emit` writes a `DomainEvent` row and runs the registered handlers **synchronously in the same transaction**; a throwing handler rolls back the whole command (D-004);
4. returns an `ActionResult` (`{ ok: true, data } | { ok: false, error: { code, message, fieldErrors? } }`). Domain errors never reach the client as exceptions; `command()` translates their message for the UI locale.

`longCommand` serves the simulator's admin screen: the runner opens its own transactions (D-079). The seed, scripts and tests call `runCommand` with `SYSTEM_ACTOR`, which bypasses permission checks and may pass a `businessDate`. `runCommand` refuses to run unless `src/modules/register.ts` (which registers every handler, D-031) was imported.

Every `DomainEvent`, `AuditLog` and `PartMovement` row carries `txId = txid_current()`. That is how training's "Behind the scenes" and the miniature find everything one command wrote.

### 3.2 Why a synchronous in-transaction bus, and why few handlers

Nothing is eventually consistent during a demo: the moment an invoice exists, its journal entry exists. Most cross-module effects are **explicit public calls** rather than handlers: operational modules invoice through `createAndIssueInvoice(ctx, input, { trusted: true })`, which posts in the same transaction (D-023), and parts posts its own stock entries (`postStockValue`). Only two handlers exist:

| Event | Handler |
|---|---|
| `VehicleStockMoved` (core) | accounting posts 37x / 603x, so vehicle stock accounts always equal the sub-ledger (D-031, D-032) |
| `BusinessDayAdvanced` (core) | sales expires reservations and quotes (D-073) |

The other events exist for timelines, training progress, the miniature and audit. They are listed in §9.

## 4. Folder structure

```
.
├── CLAUDE.md                 working summary for contributors and agents
├── docs/                     ARCHITECTURE, ROADMAP, DECISIONS, TECH_DEBT
├── messages/                 en.json, fr.json (UI) · server/fr.json (service messages) · training/<locale>.json
├── prisma/
│   ├── schema.prisma         one schema, sections per module (83 models)
│   ├── migrations/           SQL migrations, incl. hand-written triggers
│   └── seed/                 index.ts (org, users, customers, vehicles) + accounting, sales, parts, workshop history
├── scripts/                  db-reset.ts · simulate.ts · e2e-server.sh · desktop-reseed.ts
├── desktop/                  Electron app, its own npm package (D-087)
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (app)/            the authenticated shell
│   │   │   ├── dashboard/    role dashboards
│   │   │   ├── customers/ vehicles/
│   │   │   ├── sales/        pipeline, leads, quotes (builder), orders, vn-stock, vo-stock, website, police-register, catalogue, oem-portal
│   │   │   ├── workshop/     planner, repair-orders, clocking, productivity, warranty, labour-operations
│   │   │   ├── parts/        catalogue, stock, purchasing, counter, inventory
│   │   │   ├── accounting/   invoices, payments, entries, ledgers, chart, periods, trial-balance, reports
│   │   │   ├── admin/        users, roles, settings, audit, simulation
│   │   │   ├── training/     tracks, missions, glossary
│   │   │   ├── miniature/
│   │   │   └── [...missing]/ unknown URLs → the in-shell 404
│   │   └── api/              auth · export/[entity] (CSV) · pdf/[doc]/[id] · reports/fec
│   ├── components/
│   │   ├── ui/               shadcn primitives (not linted)
│   │   ├── shared/           DataTable, ActionForm, ActionButton, StatusBadge, Timeline, PageHeader, PdfButton
│   │   ├── shell/            nav.ts (the single menu definition), sidebar, top bar
│   │   ├── charts/ pdf/ training/ miniature/
│   ├── i18n/                 locale cookie, request config, server message translation
│   ├── lib/                  session, context, events, rbac, actor, money, dates, list, csv, errors, validation, db
│   └── modules/              core · admin · accounting · sales · parts · workshop · reports · simulation · training · miniature
│                             + register.ts (all event handlers)
└── tests/
    ├── unit/                 pure domain functions, i18n keys, curriculum, miniature engine
    ├── integration/          services against dms_test (helpers.ts: resetWith…, sys, balanceOf)
    └── e2e/                  Playwright, one spec per flow (Flows 1–11)
```

Every module has the same layout, minus the folders it does not need:

```
modules/<name>/
  domain/      pure functions and types (no Prisma, no I/O, no new Date()) → unit tested
  schemas/     Zod schemas for service inputs
  services/    use cases: take ctx + input, validate, use ctx.tx, audit, emit
  queries/     read models for pages, reports and exports
  handlers.ts  subscribers to other modules' events (accounting, sales)
  index.ts     public API: the only file other modules may import
```

**Boundaries.** A module imports another only through its `index.ts`; ESLint's `no-restricted-imports` enforces it for `@/modules/*/*`. Accounting never imports sales, workshop or parts. `reports` and `miniature` only read.

## 5. Cross-cutting design

### 5.1 Money, quantities, time
- Amounts are `Int` **cents**, fields suffixed `Cents`. `lib/money.ts` is the only place that rounds (half away from zero, largest-remainder allocation when a total is split).
- Rates in basis points (`2000` = 20 %). Labour time in **centi-hours** (`150` = 1.50 h). Parts quantities and PMP as `Decimal` (PMP to 4 dp); every posted value is rounded to cents.
- Business documents carry a business date (UTC midnight, `@db.Date`) from the clock; `createdAt` is the technical timestamp.

### 5.2 Document numbering (gap-free)
`modules/core/services/numbering.ts` upserts and increments `DocumentSequence` with raw SQL inside the command's transaction, so a number is locked until commit and rolled back with it. Series definitions live in `core/domain/numbering.ts` (per site or group, reset per fiscal year or never). Numbers are taken **at issue**: a draft invoice has none. Tables are `@@map`ped to snake_case but columns keep Prisma's camelCase, so raw SQL quotes them (`"nextValue"`).

### 5.3 Audit, events, timelines
`ctx.audit({ action, entityType, entityId, before?, after? })` and `ctx.emit(...)` write in the command's transaction. Entity timelines (`core/queries/timeline.ts`) merge both by `aggregateType/aggregateId = entityType/entityId`, so `emit` and `audit` must use the same entity name. Audit action codes stay English.

### 5.4 RBAC
- Permission = resource (`module.resource`, catalogue in `lib/rbac.ts`) × action (`view | create | edit | validate | delete`). Default grants per role are data in `admin/domain/role-matrix.ts`, seeded by `seedRolesAndPermissions`.
- `UserRole(userId, roleId, siteId | null)`: `null` = all sites. Services call `ctx.require(resource, action, siteId)`.
- The menu (`components/shell/nav.ts`) shows an item only with `view` on its resource. The e2e suite derives each role's expected menu from the matrix and `NAV`.
- Approvals: discount levels are rules as data (`ApprovalRule`, D-036). Above 5 % the Sales Manager approves, above 10 % the Dealer Principal; nobody approves their own quote.

### 5.5 Business clock
`BusinessClock` (one row) holds the current business date. `advanceBusinessDay()` emits `BusinessDayAdvanced`. Ageing and overdue are derived from the date when read (D-073). The workshop is open Monday to Saturday (`workshop/domain/calendar.ts`, D-088); a demo seeded on a Sunday starts on the Saturday.

### 5.6 Validation and errors
Zod runs **in the service** (`parseInput`), so CLI and simulator callers get the same validation, and field errors flow back to `ActionForm`. Rule violations throw `DomainError(code, message, params)`. Services throw English; `command()` translates through `messages/server/fr.json` (an English template with `{}` → French). A unit test fails when a service message has no French entry.

### 5.7 Lists and exports
`DataTable` is a client component fed **serializable** cells (`CellValue`: link, badge, money, date…) built in the server page. Sorting, filtering and paging are URL params parsed by `parseListParams` and whitelisted with `orderBy()`. CSV export reuses the list query through `api/export/[entity]` (its columns are defined there, apart from the page: [TECH_DEBT.md](TECH_DEBT.md) item 7).

### 5.8 i18n
UI strings go through `t()` in English and French; `messages/fr.json` must have exactly the keys of `en.json` (unit test). `formatMoney`, `formatDate` and `formatKm` default to the UI locale; pass `"en-GB"` for stored text. Page titles use `pageTitle("key")`. Stored data, CSV headers and audit codes stay English.

## 6. Domain model

`prisma/schema.prisma` is the reference: one file, one section per module. The Phase 0 ERDs drifted from it and were removed; read the schema for fields. Common conventions: `id` is a cuid, `siteId` is on every operational table, money fields end in `Cents`, business dates are `@db.Date`.

### 6.1 Context map

```mermaid
flowchart TB
  CORE["Core<br/>Group · Site · Brand · Customer · Vehicle · Supplier<br/>Numbering · Audit · Events · Clock · Settings"]
  ADMIN["Admin<br/>User · Role · Permission · ApprovalRule"]
  SALES["Sales VN/VO<br/>Catalogue · Lead · Quote · Order · Reservation · TradeIn · VoPurchase · PoliceRegister"]
  WS["Workshop<br/>Appointment · RepairOrder · Job · Clocking · WarrantyClaim"]
  PARTS["Parts<br/>Part · StockItem · PartMovement · PO · Receipt · SupplierInvoice · CounterSale · Transfer · CycleCount"]
  ACC["Accounting<br/>Account · Journal · JournalEntry · Invoice · Payment · FiscalPeriod · Mapping"]
  TRN["Training<br/>TrainingProfile · TrainingRun"]
  SALES -->|stock cars: create, status, VehicleStockMoved| CORE
  WS -->|issue parts to ROs| PARTS
  WS -->|internal RO → VO cost| SALES
  SALES & WS & PARTS -->|invoices, payments, entries| ACC
  CORE -->|VehicleStockMoved → 37x| ACC
  TRN -.->|replays events and audit rows| CORE
```

### 6.2 Models by module

| Module | Models | Notes |
|---|---|---|
| Organisation | Group, Country, VatRate, Site, Brand, SiteBrand, Department | one legal entity, invoice series per site |
| Admin | User, Role, Permission, RolePermission, UserRole, ApprovalRule, ApprovalRequest | |
| Core | Customer, Contact, Vehicle, VehicleOption, VehicleStatusHistory, Supplier, DocumentSequence, AuditLog, DomainEvent, BusinessClock, Setting | customers group-wide; stock vehicles site-scoped; `Customer.isTraining` marks training records |
| Accounting | Account, Journal, FiscalPeriod, JournalEntry, JournalLine, AccountMapping, Invoice, InvoiceLine, Payment, PaymentAllocation | entries immutable once posted (DB triggers) |
| Sales | CatalogueModel, CatalogueVersion, CatalogueOption, AddOnProduct, Lead, Quote, DealLine, TradeInAppraisal, FinancingPlan, SalesOrder, FactoryOrder, Reservation, Commission, VoPurchase, PoliceRegisterEntry, VehicleCostLine, VoPriceChange, WebEnquiry | partial unique indexes: one open order and one active reservation per vehicle; a `WebEnquiry` belongs to its lead (D-096) |
| Parts | DiscountCode, DiscountRate, Part, PartSupersession, StockItem, PartMovement, PurchaseOrder(+Line), GoodsReceipt(+Line), SupplierInvoice(+Line), CounterSale(+Line), StockTransfer(+Line), CycleCount(+Line) | `PartMovement` is the immutable stock ledger (D-049) |
| Workshop | LabourOperation, WorkshopBay, Technician, Appointment, RepairOrder, RoJob, RoLabourLine, RoPartLine, RoSubletLine, Clocking, WarrantyClaim | one payer per job (D-056) |
| Training | TrainingProfile, TrainingRun | progress is derived, not stored (D-089) |

The simulator and the miniature have no tables of their own: runs are `SimulationRun` events (D-075), and scenes are derived from audit rows.

## 7. Accounting engine

### 7.1 Posting service
Builders in `accounting/domain/entry.ts` turn documents into an `EntryDraft` whose lines reference either a mapping key (`{ key: "REVENUE_LABOUR" }`) or an account code. `postEntry(ctx, draft, { brandId? })` then:
1. resolves each key through `AccountMapping` (most specific wins: site + brand → site → brand → global); a missing key raises `mapping_missing`;
2. validates with `validateEntry` and reports every problem at once: fewer than 2 lines, a line both debit and credit or negative, an unknown or non-postable account, class 6/7 without a department, a receivable/payable account without the right party, Σ debit ≠ Σ credit;
3. finds or creates the `FiscalPeriod` of the entry date and rejects a locked one;
4. takes the next gap-free number of the journal series (`OD-2026-000042`) and writes the entry and its lines.

Postgres repeats the essential checks (D-020): a deferred trigger rejects unbalanced entries at commit, and row triggers reject inserts into locked periods and any update except lettering. Entries are immutable: manual and opening entries are corrected by `reverseEntry` (a mirrored entry linked by `reversalOfId`), invoices by credit notes.

### 7.2 Posting rules (default PCG mapping, all configurable)

Inventory is **perpetual** (D-005): purchases go to class 60x, and stock entries and exits go through 603x ↔ 37x, so the stock accounts always equal the stock sub-ledgers (vehicles through `moveVehicleStock`, parts through `moveStock`).

| Event | Journal | Debit | Credit |
|---|---|---|---|
| VN arrival: OEM invoice | AC | 607100 VN purchases (VN) + 445660 VAT deductible | 401100 OEM |
| VN arrival: stock entry | OD | 371000 VN stock | 603710 VN stock variation (VN) |
| VN / VO sales invoice | VE | 411000 customer | 707100 VN / 707200 VO (net of discount), 706500 add-ons, 445710 VAT or 445715 VAT on margin; pass-through lines with no VAT: 467100 registration certificate, 447100 eco malus; eco bonus advanced: Dr 443100 |
| Cost of sale (at invoice) | OD | 603710 / 603720 | 371000 / 372000 |
| Trade-in taken at signature | AC + OD | 607200 VO purchases (VO); then 372000 | 467400 private seller (party = customer); then 603720 |
| Trade-in settles the invoice | OD | 467400 | 411000 |
| Finance company takes over the financed amount | OD | 467300 finance company | 411000 |
| Dealer finance commission | OD | 467300 | 706600 finance commission (back-end) |
| OEM incentive claim | VE | 411100 OEM | 707100 + 445710 |
| Add-on and accessory costs (accrual) | AC | 604100 / 607400 | 408100 |
| VO purchase from a private seller | AC + BQ | 607200 (VO), then 467400 | 467400 (party = customer), then 512100 |
| VO purchase from a trader | AC | 607200 (VO) + 445660 if the trader charges VAT | 401000 supplier |
| VO stock entry / capitalised cost | OD | 372000 VO stock | 603720 (VO); the cost itself: Dr 604000 + 445660 / Cr 401000 |
| Deposit on an order | BQ/CA | 512100 / 530000 | 411000 (on account, allocated to the invoice when it is issued) |
| RO customer invoice | VE | 411000 customer | 706100 labour (WORKSHOP), 707300 parts (PARTS), 706200 sublet (WORKSHOP), 445710 |
| RO warranty | VE | 411100 OEM | 706300 warranty labour (WORKSHOP), 707400 warranty parts (PARTS) |
| RO internal (VO reconditioning, D-059) | OD | 604000 (VO), then 372000 VO stock | 706400 internal labour (WORKSHOP), 707500 internal parts (PARTS), 706200 sublet; then 603720 |
| Parts issue to RO / counter | OD | 603730 (PARTS) | 373000 parts stock, at PMP |
| Parts receipt (goods received not invoiced) | OD | 373000; 607300 (PARTS) | 603730 (PARTS); 408100 (party = supplier) |
| Supplier invoice matched | AC | 408100 at receipt value, 607300 price variance, 445660 | 401100 OEM / 401000 (lettered when paid) |
| Inventory variance | OD | 603730 (PARTS) | 373000 (or reverse) |
| Parts transfer between sites | OD | receiver 373000; sender 181000 | receiver 181000; sender 373000 |
| Customer payment | BQ/CA | 512100 bank / 530000 cash / 467300 finance company | 411000 |
| Supplier payment | BQ | 401000 / 401100 | 512100 (Friday payment run, D-078) |
| Year-end close (D-095) | OD | each income account, per department | each expense account, per department; the net to 120000 (profit, credit) or 129000 (loss, debit) |

Exact accounts are data in `AccountMapping`; the table above is the default for France (`accounting/domain/default-chart.ts`).

### 7.3 VAT
- `VatRate` per country with validity dates; invoice lines carry a `vatRateCode` and a regime.
- **Margin regime** (used goods, art. 297 A CGI): VAT base = (sale price incl. VAT − purchase price) × rate / (1 + rate), floored at zero; no VAT shown on the invoice; legal mention from settings. Reconditioning is **not** deducted from the margin base (assumption 5).
- VAT return per month (D-065): collected by rate and regime, deductible, margin base, net due, and the unexplained difference against the ledger.

### 7.4 Period close and year end
- Monthly `FiscalPeriod`s, created on first use (`ensurePeriod`). The checklist (`closeChecklist`) blocks unless the period is open, earlier periods with entries are locked, the business date is past month end and the period balances; draft invoices only warn. A locked period rejects postings in the service and in the database. Only Admin (`accounting.period:delete`) reopens, latest locked first, with an audited reason. The periods screen links the month's close pack: trial balance, P&L, VAT, ageing (D-070).
- **Year end (D-095).** Locking December closes its year in the same command: one `YEAR_END` entry per site, journal OD, dated 31 December, brings every class 6/7 balance (per account and department) to zero into `YEAR_RESULT_PROFIT` (120000) or `YEAR_RESULT_LOSS` (129000). Balance-sheet accounts are never re-posted, because the ledger keeps running balances. Reopening December reverses the close. The P&L, the gross margin and the trial balance read lines through `notYearEnd`, so a closed year still reads as it was earned. **Any new query over classes 6/7 needs that filter.**

### 7.5 Reports and exports
Trial balance, general and party ledgers with lettering, ageing (not due, 1–30, 31–60, 61–90, over 90; D-064), P&L and gross margin by department (D-063), stock value (VN/VO/parts reconciled to 37x), VAT return (D-065), FEC (the 18 standard columns, `|`-separated; D-066). The FEC leaves closing entries out and opens each year with computed à-nouveaux (journal AN, 1 January: balance-sheet balances per party, plus any unclosed result).

Journal-only reports live in accounting (`queries/reports.ts`, pure rules in `domain/reports.ts`). Reports that combine modules live in the read-only `reports` module (D-062):
- **Role dashboards** (`getRoleDashboard`, D-067): the widgets per role are data in `reports/domain/dashboards.ts` and reuse the report queries, so a dashboard cannot disagree with a report. Charts use `--chart-1..4` (VN, VO, workshop, parts) with a table beside each (D-068).
- **Printable documents** (D-069): `getPrintableDocument` builds one neutral `PrintDoc` (order form, invoice, credit note, repair order, warranty claim), and `components/pdf/print-document.tsx` lays it out. Legal mentions come from the `documents.legalMentions` setting.

## 8. Operational modules

### 8.1 Sales (VN/VO)
- `acceptQuote` turns a quote into an order in one transaction: the car comes off sale (or a factory order is placed), the trade-in enters VO intake with its purchase posting, the reservation converts and the lead is won. `invoiceOrder` issues and settles the invoice: cost of sale, trade-in and finance-company payments, deposits, finance commission, OEM incentive claim, add-on accruals, police-register exit. `deliverOrder` needs a settled invoice.
- Quote pricing is one pure function (`domain/pricing.ts`), used by both the builder's live preview (`previewQuote`, nothing saved) and save (D-042). Guards and approval levels are in `domain/workflow.ts`. The pipeline board derives each card's column from lead, quote and order status, with no drag-and-drop (D-043).
- Stock cars are created, moved and repriced only by the sales flows (`{ trusted: true }` calls into core); the vehicle screens handle customers' cars and descriptive fields (D-048).
- Mocked integrations: a deterministic VO market valuation (`domain/market.ts`, D-083) in the quote builder and VO purchase form, an OEM order portal that ships or delays factory orders (D-084), and the group's used-car website (D-096). The website reads the VO stock live (every car on sale or reserved with a price is online, badges derived in `domain/website.ts`) and its forms call `receiveWebEnquiry` as the `WEBSITE_ACTOR` integration through `integrationCommand`: customer matched by email or created, the visitor's car registered, the lead reused or created and routed, all in one transaction.

### 8.2 Parts
Every stock change goes through `services/shared.ts` `moveStock`: row lock, PMP to 4 dp, an immutable `PartMovement`, and the posting in the same command (D-049). Receipts accrue 408100; supplier invoices clear it at receipt value, send price differences to 607300, and wait in VARIANCE above the `parts.invoiceTolerance` setting (D-050). Transfers post through 181000 at each site (D-051). Counter sales reserve stock when confirmed and invoice at PMP (D-053). Supersessions redirect old references (D-052).

### 8.3 Workshop
A repair order holds jobs, each with one payer that sets its labour rate, parts price class and revenue accounts (`domain/pricing.ts`, D-056). Parts lines issue stock at once unless the job awaits approval (D-057). `invoiceRepairOrder` issues one invoice per payer: customer, each insurer, and one per warranty job to the brand's OEM customer with a `WarrantyClaim` (D-058). Internal ROs post an OD entry and call sales `capitaliseRepairOrder`, so 372000 still equals the VO sub-ledger (D-059). Productivity = clocked ÷ available, efficiency = billed ÷ clocked (D-060).

## 9. Domain events

Declared by module augmentation of `DomainEventMap` (`declare module "@/lib/events"`) in the service that emits them.

| Module | Events |
|---|---|
| core | `CustomerCreated`, `CustomerUpdated`, `SupplierCreated`, `VehicleCreated`, `VehicleStatusChanged`, `VehicleStockMoved`, `BusinessDayAdvanced` |
| accounting | `InvoiceIssued`, `PaymentRecorded`, `JournalEntryPosted`, `PeriodLocked`, `PeriodReopened`, `FiscalYearClosed`, `FiscalYearReopened` |
| sales | `LeadCreated`, `LeadStageChanged`, `QuoteCreated`, `QuoteStatusChanged`, `SalesOrderConfirmed`, `FactoryOrderPlaced`, `SalesOrderInvoiced`, `SalesOrderDelivered`, `SalesOrderCancelled`, `VehicleReserved`, `ReservationClosed`, `VehicleReceived`, `VoPurchased`, `TradeInHandedBack`, `VehicleCostAdded`, `VoRepriced`, `WebEnquiryReceived` |
| parts | `PurchaseOrderSent`, `GoodsReceived`, `SupplierInvoiceRecorded`, `CounterSaleInvoiced` |
| workshop | `AppointmentBooked`, `RepairOrderOpened`, `JobDecided`, `ClockedOff`, `RepairOrderInvoiced`, `RepairOrderClosed`, `WarrantyClaimDecided`, `WarrantyClaimsPaid` |
| simulation | `SimulationRun` (the run's report and invariants, D-075) |

Handlers: see §3.2. Training rules name these event types (or audit actions) to tick steps; the miniature uses events of the same `txId` as effects.

## 10. Simulation, training, miniature

### 10.1 Simulation (D-071–D-080)
`runSimulation(starter, { days, site?, rates })` loops day by day. On open days, each site's `accountingDay`, `salesDay`, `workshopDay` and `partsDay` (`simulation/services/`) call the other modules' public services as the site's own users (`loadCast`), each step in its own transaction through `sim.step(name, actor, siteId, fn)`. A `DomainError` is recorded as a skipped step; anything else stops the run. Then the clock advances. The runner is stateless: it reads open records each day, and per-record decisions use `unit(seed, id, purpose)` (`domain/random.ts`). Rates live in `domain/config.ts`, which also feeds the admin form and the CLI flags. A run ends with a `SimulationRun` event holding its report and invariants (journal debit = credit, stock accounts = sub-ledgers). The admin screen runs it as an in-memory background job, one at a time, stopped between days (D-079). Suppliers are paid on Fridays (D-078). The simulator leaves training records alone.

### 10.2 Training (D-089, D-090)
- Missions are data: `training/domain/tracks/*.ts`, with texts in `messages/training/<locale>.json`. There is one track per job plus an intro.
- Progress is **derived**, never stored step by step. `evaluateRun` (pure) replays the `DomainEvent` and `AuditLog` rows since the run started, so business commands know nothing of training. A step's rule names an event type or audit action (with conditions on bindings such as `$quote`), a page visit, or an acknowledgement.
- Each mission's setup creates its own records (`Customer.isTraining`). Colleague steps run the real services as another job holder.
- The trainee is the `dms_trainee` cookie's `TrainingProfile`, not the signed-in user.
- The panel (`components/training/panel.tsx`, in the `(app)` layout) refreshes on navigation and on the `dms:changed` event that `ActionForm`, `ActionButton` and the quote builder fire (`notifyChanged()`). It outlines targets by `data-testid`, and the curriculum unit test checks that every target, route, menu key and text exists. "Behind the scenes" lists what one command wrote, found by `txId`.

### 10.3 Miniature (D-092, D-093)
- Read-only. `getMiniatureDay` and `getMiniatureSince` read a site's `AuditLog` rows (by business date, or after a cursor with a 30 s look-back) and the `DomainEvent`s of the same `txId`.
- `toScenes` (pure) makes one scene per transaction, driven by its highest-ranked action (`RULES`); the other rows add effects (entries, invoices, cash, cars sold). The figure comes from the record (the clocking's technician, the RO's advisor, the deal's salesperson), because the simulator acts as managers.
- Replay gives each scene a time of day (`scheduleDay`).
- The client `Director` (`components/miniature/engine.ts`, pure and unit-tested) books figures and cars until they are free and plans their walks. `diorama.tsx` draws the site in SVG as a white model, where only the scene being acted is in colour (`--mm-*` CSS variables, light and dark).
- A new audit action needs a rule in `RULES`: the scenes test lists every action the seed writes.

## 11. Desktop app (D-087)

`desktop/` is its own npm package (Electron + electron-builder), outside the root tsconfig and ESLint and typechecked in CI.
- **Start-up.** The main process (`src/main.ts`) starts Postgres with `initdb`/`pg_ctl` from the `@embedded-postgres/*` binaries (`src/postgres.ts`): free port, clean stop, recovery from a crash. On first launch it restores `build/demo/demo.sql.gz`. It then forks the Next.js standalone server (`NEXT_STANDALONE=1` → `.next-desktop`) with `utilityProcess` and opens `http://127.0.0.1:<port>/`. Nothing listens beyond 127.0.0.1, and `DEMO_MODE` is on.
- **Menu.** Reset restores the dump. Reseed runs the bundled seed (`scripts/desktop-reseed.ts`) at today's date.
- **Releases.** A new migration changes the shipped dump, and the app replaces older data with it. When a code path reads files at run time, check that it is traced into the standalone build (as the pdfkit fonts are in `next.config.ts`).
- **Builds.** `desktop.yml` builds and smoke-tests macOS arm64, macOS x64 and Windows x64 on a `v*` tag and drafts a GitHub Release. Installers are unsigned for now.

## 12. Testing

| Layer | Tool | Scope |
|---|---|---|
| Unit | Vitest (`tests/unit`) | every `domain/` function: money, VAT (standard and margin), pricing, margins, APR, commission, PMP, replenishment, labour billing and productivity, entry builders (incl. random invoices), year-end close, periods, reports, FEC, dashboards, training progress and curriculum, miniature scenes, schedule and director, i18n keys, desktop helpers |
| Integration | Vitest + `dms_test` (`tests/integration`) | services in real transactions: posting rules and DB triggers, flows per module, double sale, approvals, payer split, PMP, 373000 = sub-ledger, year end, simulation runs with invariants, training missions played through the services |
| E2E | Playwright (`tests/e2e`) | Flows 1–11 against a freshly seeded `dms_e2e` and a production build: sale with trade-in, workshop visits, parts cycle, month-end close, simulation, French, integrations, training, miniature, plus login and menus per role |
| Desktop | Playwright Electron (`desktop/tests`) | first launch, sign-in, dashboard, PDF, a simulated day, quit and relaunch, Reset, Reseed, Training |

Vitest runs files serially (they share `dms_test`). The e2e specs share one database and run in order: `zz-simulation.spec.ts` runs last because it moves the clock ([TECH_DEBT.md](TECH_DEBT.md) item 8). The weekly Calendar workflow runs the e2e suite seeded on a Sunday, a Monday, a 1st of the month and 2 January (D-094).

## 13. Seed

- `npm run db:reset` migrates, truncates every table and reseeds (refusing anything but a local `dms_*` database; D-015). Seeding takes about 200 s.
- `prisma/seed/index.ts` creates reference data directly (org, 3 sites, 2 brands, ~25 users, ~300 customers, vehicles). Business objects all go through services. History covers the six months before the business date: today, or `SEED_TODAY`, or the Saturday when that is a Sunday. It is generated by the seed's own per-module generators, run inside the accounting day loop through `HistoryHooks` (D-044, D-074): about 1,000 repair orders, 165 sales orders, 640 counter sales and 180 parts orders. Months before the last finished one are locked; locking a December closes its year.
- Deterministic: `faker.seed(42)`, plus separate Faker instances for sales (4242), parts (4343), the workshop (4444) and the website (4545, run after the history: the ageing review's price cuts and a few web enquiries per site, D-096). Do not reorder Faker calls casually; append new generators at the end. Workshop job templates are shared with the simulator (`simulation/domain/templates.ts`).
- Seed v1 stock is replayed as history, so the opening entry holds only what was present at the opening. Parts opening stock is valued in 373000 by the opening entry (D-054).
