# ICP and personas

[Contents](README.md) · **ICP and personas** · [Customer outcomes](outcomes.md) · [Success plan](success-plan.md)

This document describes who the DMS is for: the typical account (a dealer group), then the ten jobs that use it every day. Each card links a job to what it sees and does in the simulator, so the CSM can replay it with the demo account given.

Labels in **bold** are the DMS screen labels in English. Size bands and market assumptions must be checked with the sales team: they do not come from customer data.

## 1. Account ICP: the multi-site dealer group

### The demo account

The simulator plays a typical customer: **Groupe Atlantique Automobiles**, one legal entity, three sites (Nantes, Rennes, Angers) and two franchised brands. Each site sells new (VN) and used (VO) cars, has its workshop and its parts store, and invoices on its own series. Six months of history are already in the database.

### Typical profile (assumptions)

| Criterion | Target profile |
|---|---|
| Business | Car dealer: VN under a manufacturer contract, VO, after-sales (workshop), spare parts |
| Structure | A group of 2 to 10 sites, one or more brands, often one legal entity with an invoice series per site |
| Size | A few dozen to a few hundred employees; each site has its department heads |
| Country | France: VAT on margin, police register, FEC, French chart of accounts. The DMS reads these rules from its settings, not from code |
| Organisation | Group management, central accounting, sales, workshop and parts teams per site |

### Buying triggers

- **Growth**: buying a site or a brand; the group's tools no longer keep up.
- **Month-end pain**: closing takes days of exports and spreadsheets; nobody knows whether counted stock equals book stock.
- **Leaking margin**: discounts given without control, ageing used cars, manufacturer warranty never claimed, dead parts stock.
- **Flying blind**: management waits for the month to end to know what each business earned.
- **Control and compliance**: FEC, VAT return, police register, audit.
- **Staff turnover**: each new salesperson or service advisor takes weeks to become autonomous.

### Buying committee and roles in the account

| Role in the account | Who | What they expect | Persona |
|---|---|---|---|
| Economic sponsor | Dealer principal or group MD | Margin per business, stock under control, faster decisions | [Dealer Principal](#21-dealer-principal) |
| Finance and compliance | Accountant, CFO | Fast close, reliable entries, VAT and FEC without rework | [Accountant](#29-accountant) |
| Business champions | Sales manager, service manager, parts manager | Their business run on figures they trust | [Sales Manager](#22-sales-manager), [Service Manager](#24-service-manager), [Parts Manager](#27-parts-manager) |
| Tool owner | DMS administrator (often in finance or IT) | Right permissions, settings kept up to date, new hires trained | [Admin](#210-admin) |
| End users | Salespeople, service advisors, technicians, parts advisors | Less typing, no retyping, instant answers for the customer | [Salesperson](#23-salesperson), [Service Advisor](#25-service-advisor), [Technician](#26-technician), [Parts Advisor](#28-parts-advisor) |

The sponsor signs and finance checks, but end users make adoption happen, and so the renewal.

### Fit signals

| Good fit | Weak fit |
|---|---|
| Several sites to consolidate | Single-site independent garage with no VN and no stock |
| VN and VO, workshop and parts under one roof | One business only (for example VO only or workshop only) |
| Wants to manage margin per business | Management limited to cash |
| Accounting kept in-house, or wants it to be | Fully outsourced accounting with no data exchange |
| Willing to change processes (approvals, close) | Expects a tool that copies the spreadsheets as they are |

### Value hypothesis per business

| Business | What the DMS changes |
|---|---|
| VN | Each discount goes through an approval set by its size; a signed order updates stock, trade-in and lead in one go |
| VO | A used car's cost includes its reconditioning; its age shows every day; the web advert follows stock without retyping |
| Workshop | Billed time is compared with clocked time; each payer gets its own invoice; each warranty job becomes a claim to the manufacturer |
| Parts | Orders go out before stock runs out; stock is valued at PMP; supplier invoice variances are approved before they are posted |
| Accounting | Each operation posts its entries when it happens; book stock equals physical stock; the close is a checklist |

## 2. The ten personas

Every card follows the same template. Permissions come from the default matrix (**Admin → Roles & permissions**), which each customer can change. Demo accounts all use the password `demo1234`; in demo mode the sign-in page offers one-click access, and **Switch user (demo)** moves from one role to another.

Site users see only their site. The dealer principal, the accountant and the admin pick a site, or all sites, in the top bar.

### 2.1 Dealer Principal

| | |
|---|---|
| DMS role | **Dealer Principal** (group, all sites) |
| Demo account | `dealer.principal@dms.test` |
| Training | **Dealer principal** track: "Run the group" |
| Reports to | General management; manages the department heads |

**What they want.** To know every day what each business earns, where money sleeps (aged used cars, parts stock, receivables) and which decisions wait for them.

**What they do in the DMS.**
- Sees everything, for one site or the group.
- Approves discounts above 10 % of the list price (above 5 %, the sales manager does).
- Has full sales rights and can validate repair orders and accounting periods.

**KPIs** (**Dashboard**): **Units sold**, **Gross margin by department** (VN, VO, workshop, parts), **Gross margin by month**, **Stock ageing**, **Workshop productivity**, **Parts turnover**, **Receivables ageing**. The detail is in **Accounting → Reports** (**P&L by department**, **Stock value**). The dashboard and the reports read the same queries, so their figures always match.

**Typical pains.** Figures known a month late; each department head has their own version; VO margin melting without anyone knowing why.

**Moments of truth.** A discount above 10 % to approve; the monthly margin review; a decision to buy back or cut the price of an aged used car.

**Discovery questions.**
- Which figure do you look at first on Monday morning, and where does it come from today?
- How long after month-end do you know the margin per business?
- Who decides on an exceptional discount, and how do you find out?

**Common objection.** "My department heads already have their spreadsheets." → Those spreadsheets do not agree with the books; here, the dashboard and the books read the same source.

**Adoption signals.** Opens the dashboard several times a week; discounts waiting for them are handled quickly; quotes DMS figures in management meetings.
**Risk signals.** Asks for Excel exports again; **Discounts to approve** pile up.

**How to support them.** Show them a figure they could not get before (gross margin by department, day by day), then build the value review around their top three priorities.

### 2.2 Sales Manager

| | |
|---|---|
| DMS role | **Sales Manager** (one site) |
| Demo account | `sales.manager.nantes@dms.test` (also `rennes`, `angers`) |
| Training | **Salesperson**, then **Sales manager**: "Protect the margin", "Buy a used car", "Order from the factory" |
| Reports to | Dealer principal; manages the salespeople |

**What they want.** To sell more without giving cars away: hold the front-end and back-end margin, turn the used-car stock and order the right new cars.

**What they do in the DMS.**
- Full sales rights (including approve and delete) and rights on the site's vehicles.
- Approves discounts above 5 %. Buys used cars (**Buy a used car**), starts their reconditioning, puts them on sale and changes their price (**Reprice**).
- Places factory orders and follows the **OEM portal**.
- Reads the **Website** and handles "Sell your car" requests.

**KPIs**: **Units sold**, **Gross margin by department** and **Gross margin by month** (VN and VO), **Stock ageing** (alerts at 60, 90 and 120 days). Counters: **Open leads**, **Quotes awaiting the customer**, **Discounts to approve**, **Orders not delivered**, **Front-end margin**, **Back-end margin**, **VO > 90 days**, **VN ordered / in transit**.

**Typical pains.** Finds out about discounts after the order is signed; used cars stay 120 days in stock; website leads arrive by email and get lost.

**Moments of truth.** Approving a discount (with the quote's **Dealer view**, which shows the margin); buying a used car at the right market value; cutting the price of an aged used car.

**Discovery questions.**
- How many used cars are past 90 days today, and what do they cost you?
- How do you track back-end margin per salesperson?
- What happens to a test-drive request received on your website?

**Common objection.** "Approvals will slow my salespeople down." → Only discounts above the threshold wait, and the request shows at once on the **Pipeline** and the dashboard.

**Adoption signals.** Discounts approved the same day; aged used cars repriced; web leads handled.
**Risk signals.** **Discounts to approve** waiting for days; the "Critical" ageing band growing; quotes expiring (valid 15 days).

**How to support them.** Start with the discount approval flow (an immediate margin gain), then the used-car ageing, reviewed every week.

### 2.3 Salesperson

| | |
|---|---|
| DMS role | **Salesperson** (one site) |
| Demo account | `salesperson1.nantes@dms.test`, `salesperson2.nantes@dms.test` (and other sites) |
| Training | **Salesperson**: "A walk-in customer", "Sell a new car with a trade-in", "Sell a used car" |
| Reports to | Sales manager |

**What they want.** To turn more leads into sales, produce the right quote in minutes (trade-in and finance included) and earn their commission.

**What they do in the DMS.**
- Creates and edits customers, leads (**New lead**), quotes (**New quote**), orders and trade-ins.
- Looks up VN and VO stock and the catalogue.
- Asks the **Market price** to value a trade-in.

**KPIs**: **My units sold** (their own sales), **Stock ageing** (to push the right cars). Their default commission: 10 % of the front-end margin, plus €50 per add-on product, plus 20 % of the finance commission.

**Typical pains.** Retypes the customer at each step; works out the trade-in and finance by hand; waits for the manager's answer without knowing where the request stands.

**Moments of truth.** The quote built in front of the customer; **Save and ask for approval**; **Customer signs the order**; **Hand over the vehicle**.

**Discovery questions.**
- How long does it take you to produce a quote with a trade-in and finance?
- Where do you note your leads, and what happens to those who do not sign at once?

**Common objection.** "It's more typing." → The customer is entered once and flows into the quote, the order, the invoice and the police register; the commission works itself out.

**Adoption signals.** Every visit gives a lead; quotes are made in the DMS, not on paper; the pipeline stays current.
**Risk signals.** Few open leads compared with sales; quotes created on the same day as the order (the pipeline is filled in afterwards).

**How to support them.** Have them do the "Sell a new car with a trade-in" mission: they see at once that their work feeds everything else.

### 2.4 Service Manager

| | |
|---|---|
| DMS role | **Service Manager** (one site) |
| Demo account | `service.manager.nantes@dms.test` |
| Training | **Service advisor** and **Technician**, then **Service manager**: "Quality and productivity", "Prepare a used car", "Warranty claims" |
| Reports to | Dealer principal; manages service advisors and technicians |

**What they want.** To fill the workshop, bill the hours produced, deliver on time and right first time, and get warranty paid by the manufacturer.

**What they do in the DMS.**
- Full workshop rights: planner, repair orders, clocking, warranty, labour catalogue.
- Runs the **Quality check** before handover and reconditions used cars on an **Internal repair order**.
- Looks up parts stock and invoices.

**KPIs**: **Workshop productivity** (productivity = clocked ÷ available; efficiency = billed ÷ clocked, per technician), **Gross margin by department** and **Gross margin by month** (workshop, parts). Counters: **Repair orders in progress**, **Ready to invoice**, **Awaiting customer approval**, **Appointments today**, **Invoiced this month**, **Efficiency this month**, **Open warranty claims**.

**Typical pains.** Clocked hours never billed; finished repair orders waiting for their invoice; forgotten warranty claims; used-car reconditioning that costs money without that cost reaching the used-car stock.

**Moments of truth.** The quality check; the productivity review per technician; a rejected warranty claim.

**Discovery questions.**
- Do you know each technician's efficiency last month?
- How many finished repair orders are waiting for their invoice right now?
- How does the cost of reconditioning a used car reach the car's cost price?

**Common objection.** "My technicians won't clock." → Clocking takes two clicks (**Clock on** / **Clock off**), and it is what shows the gap between time sold and time spent.

**Adoption signals.** Every technician clocks daily; **Ready to invoice** stays low; warranty claims sent within the week.
**Risk signals.** Productivity close to zero (nobody clocks); **Ready to invoice** climbing; **Open warranty claims** ageing.

**How to support them.** Set up clocking in the first week (without it, no workshop figure means anything), then a monthly **Productivity** review.

### 2.5 Service Advisor

| | |
|---|---|
| DMS role | **Service Advisor** (one site) |
| Demo account | `service.advisor.nantes@dms.test` |
| Training | **Service advisor**: "From phone call to repair order", "Invoice and hand back", "A warranty repair" |
| Reports to | Service manager |

**What they want.** A customer well received and well informed: an appointment kept, extra work approved by the customer and a correct invoice for each payer.

**What they do in the DMS.**
- Books appointments in the **Planner** (**Book an appointment**) and checks the car in (**Check in**: mileage, damage, the customer's request).
- Opens the repair order: labour from the catalogue, parts from stock, one payer per job (customer, insurance, warranty, internal).
- Gets extra work approved, invoices (one invoice per payer), takes payment and hands the car back (**Hand over car**).
- Creates warranty claims.

**KPIs**: **Workshop productivity** (site view). Counters: **Appointments today**, **Repair orders in progress**, **Ready to invoice**, **Awaiting customer approval**.

**Typical pains.** Paper planner; extra work done without the customer's approval; one invoice for several payers; customer waiting at the desk.

**Moments of truth.** Checking the car in; calling the customer about extra work; the handover.

**Discovery questions.**
- How do you know a customer approved extra work?
- What happens when one visit is paid partly by the customer and partly by the insurer?

**Common objection.** "Check-in will take longer." → What is recorded at check-in (damage, mileage) avoids disputes at handover, and the car's service history is right there.

**Adoption signals.** Every visit starts with an appointment; extra work goes through **Approve** / **Decline**; no repair order invoiced outside the DMS.
**Risk signals.** Repair orders created without an appointment; **Awaiting customer approval** stays full (the customer is not called back).

**How to support them.** The missions "From phone call to repair order" then "Invoice and hand back" cover their whole day, in an hour.

### 2.6 Technician

| | |
|---|---|
| DMS role | **Technician** (one site) |
| Demo account | `technician1.nantes@dms.test`, `technician2.nantes@dms.test` |
| Training | **Technician**: "Your job card" |
| Reports to | Service manager |

**What they want.** To know what to do, have their parts, and have their work recognised.

**What they do in the DMS.** Reads and updates their repair orders; **Clock on** / **Clock off** on each job; marks **Job done**; looks up the labour catalogue and the parts catalogue.

**KPIs**: **My productivity** (their clocked time against their available time, and billed against clocked).

**Typical pains.** Unreadable paper job cards; parts not ready; feeling watched by clocking.

**Moment of truth.** The first month they see their own efficiency.

**Discovery question.** How do you know today which job to do next, and with which parts?

**Common objection.** "Clocking is there to watch me." → It also shows when the labour time is too short for the real work: it is an argument for them.

**Adoption signals.** One clocking per job, every day.
**Risk signals.** Lump clockings at the end of the day; jobs never marked **Job done**.

**How to support them.** A ten-minute demo at the workstation, with the service manager present; show **My productivity** at the end of the first week.

### 2.7 Parts Manager

| | |
|---|---|
| DMS role | **Parts Manager** (one site) |
| Demo account | `parts.manager.nantes@dms.test` |
| Training | **Parts advisor**, then **Parts manager**: "Reorder before you run out", "Dead stock" |
| Reports to | Dealer principal (or after-sales manager) |

**What they want.** The right stock: never out of what sells, no money tied up in what does not, and correct supplier invoices.

**What they do in the DMS.**
- Full parts rights: catalogue, stock per site and bin, purchasing, counter, inventory.
- Orders from the **Suggestions** (parts below their minimum, topped up to their maximum) and receives goods (the PMP is recalculated).
- Matches supplier invoices and approves variances above the tolerance (**Approve and post**).
- Runs transfers between sites and cycle counts.

**KPIs**: **Parts turnover** (turns a year, days of cover), **Gross margin by department** and **Gross margin by month** (parts). Counters: **Parts stock value**, **Items below min**, **Open supplier orders**, **Invoices in variance**, **Supplier invoices due**, **Counter sales (month)**, **Counter margin (month)**, **Obsolete items (12 months)**.

**Typical pains.** Stock-outs that block the workshop; dead stock nobody looks at; supplier invoices paid without checking the price.

**Moments of truth.** The morning order from the **Suggestions**; an invoice in variance; the stock count.

**Discovery questions.**
- How many days of stock do you hold, and how many items have not moved for a year?
- Who checks that a supplier invoice matches what was received, at the right price?

**Common objection.** "I know my stock by heart." → **Obsolete items (12 months)** and days of cover put a euro figure on it, site by site.

**Adoption signals.** Orders made from the **Suggestions**; **Invoices in variance** handled within the week; regular cycle counts.
**Risk signals.** **Items below min** not going down; orders created by hand outside the suggestions; dead stock growing.

**How to support them.** Set the min/max of the 20 % of items that make most of the sales, then follow turnover every month.

### 2.8 Parts Advisor

| | |
|---|---|
| DMS role | **Parts Advisor** (one site) |
| Demo account | `parts.advisor.nantes@dms.test` |
| Training | **Parts advisor**: "A garage at the counter" |
| Reports to | Parts manager |

**What they want.** To serve the garage, the private buyer and the workshop quickly, at the right price, with the right part number.

**What they do in the DMS.**
- **New counter sale**: quote, stock reserved when confirmed, invoice and payment.
- Creates supplier orders and receives goods.
- Enters stock counts; looks up catalogue and stock.

**KPIs**: **Parts turnover** (site view), **Counter sales (month)**.

**Typical pains.** Superseded part numbers hard to find; trade or retail prices worked out by hand; a part sold when it was promised to the workshop.

**Moments of truth.** A garage owner at the counter waiting for a price; a superseded part number.

**Discovery question.** How do you find a trade customer's price, and the part number that replaces a part?

**Common objection.** "Writing it on a pad is quicker." → The discount for the price class and the replacement part number come up on their own, and a reserved part cannot go anywhere else.

**Adoption signals.** All counter sales go through the DMS; few stock-count differences.
**Risk signals.** Repeated stock-count differences (issues not recorded).

**How to support them.** The "A garage at the counter" mission, then an hour at the counter with them in the first week.

### 2.9 Accountant

| | |
|---|---|
| DMS role | **Accountant** (group, all sites) |
| Demo account | `accountant@dms.test` |
| Training | **Accountant**: "Get paid", "Pay a supplier", "Correct, never erase", "Month-end" |
| Reports to | Management or CFO |

**What they want.** Correct books without retyping, a fast close, VAT and FEC produced without rework, and receivables that come in.

**What they do in the DMS.**
- Full accounting rights except delete: entries, invoices and credit notes, payments and lettering, chart of accounts, periods, reports.
- Looks up orders, stock, repair orders and warranty claims, and validates parts stock counts.
- Reads the **Activity log**.

**KPIs**: **Gross margin by department**, **Gross margin by month**, **Receivables ageing**, **Payables ageing**, **VAT** (due). Reports: **P&L by department**, **VAT return**, **Stock value** (stock reconciled with accounts 371, 372 and 373), **Trial balance**, **FEC export**.

**Typical pains.** Retyping the other departments' invoices; book stock different from physical stock; a close that takes days; corrections that erase the trail.

**Moments of truth.** **Month-end checklist** then **Lock period**; a correction with **Reverse** or a credit note; locking December, which also closes the fiscal year.

**Discovery questions.**
- How many days after month-end is the period locked?
- How do you reconcile used-car and parts stock with your class 37 accounts?
- How much of your time goes into retyping?

**Common objection.** "I want to stay in control of the entries." → Automatic entries follow visible rules, and nothing is erased: corrections go through a reversal or a credit note, with the trail.

**Adoption signals.** Period locked every month; lettering up to date; **Stock value** with no difference.
**Risk signals.** Many manual OD entries; reopened periods; draft invoices blocking the checklist.

**How to support them.** Do the first close with them, following the **Month-end checklist**; this is often where the finance sponsor becomes a promoter.

### 2.10 Admin

| | |
|---|---|
| DMS role | **Admin** (group, all rights) |
| Demo account | `admin@dms.test` |
| Training | No dedicated track: **Discover the dealership**, then the tracks of the jobs they support |
| Reports to | Management, finance or IT; often the CSM's day-to-day contact |

**What they want.** A tool that runs: the right permissions for everyone, correct settings, new hires trained fast, and an answer when someone asks "who did this?".

**What they do in the DMS.**
- All rights. Manages **Roles & permissions** (an editable matrix per role) and looks up **Users** and **Settings** (sites, labour rates, VAT rates, business rules, numbering series).
- Reads the **Activity log**.
- Runs the **Simulation** to move the demo forward; follows new hires' **Training**.

**KPIs**: the same dashboard as the dealer principal; for them, usage health shows in the **Activity log** (who does what, every day).

**Typical pains.** Permissions too wide or too narrow; new hires stuck for lack of training; audit requests with no trail.

**Moments of truth.** A new employee's first day; a request from the statutory auditor; opening a new site.

**Discovery questions.**
- How long does it take today for a new salesperson to become autonomous?
- Who decides that a role can approve a discount or a supplier invoice in variance?

**Common objection.** "I don't have time to train everyone." → **Training** has each new hire do their job's missions, on the real demo data, without a trainer.

**Adoption signals.** Permission matrix reviewed; every new hire has finished **Discover the dealership** and their track.
**Risk signals.** Many users with the Admin role; shared accounts.

**How to support them.** Make them the CSM's relay: a monthly check-in on usage (Activity log), new hires' training and settings to change.
