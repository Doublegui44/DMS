# Customer outcomes per persona and feature

[Contents](README.md) · [ICP and personas](icp.md) · **Customer outcomes** · [Success plan](success-plan.md)

A **customer outcome** is the business result a user gets from the DMS, for example "fewer used cars past 90 days". It is not a feature ("the DMS shows stock ageing"). The CSM sells, supports and measures outcomes.

## How to read this document

- **Adoption**: the sign that the tool is used as intended. It moves within weeks.
- **Value**: the business indicator that proves the result, and the screen where to read it. It moves within months.
- **Demo proof**: the path to replay in the simulator (demo user, screen, button), to show the outcome to a customer or to learn it.
- **Mission**: the **Training** mission that practises the action.

Every indicator listed is computed by the DMS. This document gives no target figures: each customer sets their own at kickoff, from their own baseline (see the [Success plan](success-plan.md)).

Persona abbreviations (cards in [ICP and personas](icp.md)): **DP** dealer principal · **SM** sales manager · **SP** salesperson · **SVM** service manager · **SA** service advisor · **TEC** technician · **PM** parts manager · **PA** parts advisor · **ACC** accountant · **ADM** admin.

## Feature × persona matrix

P = primary user (the outcome is theirs) · S = secondary (benefits or contributes) · blank = not concerned.

| # | Feature | DP | SM | SP | SVM | SA | TEC | PM | PA | ACC | ADM |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [Customers and vehicles](#1-customers-and-vehicles) | S | S | P | S | P | | S | S | S | |
| 2 | [Pipeline and quotes](#2-pipeline-and-quotes) | S | P | P | | | | | | | |
| 3 | [Orders, invoicing and delivery](#3-orders-invoicing-and-delivery) | S | P | P | | | | | | S | |
| 4 | [Trade-ins and market price](#4-trade-ins-and-market-price) | | P | P | | | | | | | |
| 5 | [VN stock, factory orders and OEM portal](#5-vn-stock-factory-orders-and-oem-portal) | S | P | S | | | | | | S | |
| 6 | [VO stock, reconditioning and police register](#6-vo-stock-reconditioning-and-police-register) | S | P | S | S | | | | | S | |
| 7 | [Used-car website and web leads](#7-used-car-website-and-web-leads) | S | P | P | | | | | | | |
| 8 | [Workshop planner and check-in](#8-workshop-planner-and-check-in) | | | | S | P | | | | | |
| 9 | [Repair orders with several payers](#9-repair-orders-with-several-payers) | | | | P | P | S | | | S | |
| 10 | [Clocking, productivity and efficiency](#10-clocking-productivity-and-efficiency) | S | | | P | S | P | | | | |
| 11 | [Manufacturer warranty](#11-manufacturer-warranty) | | | | P | P | | | | S | |
| 12 | [Parts purchasing](#12-parts-purchasing) | | | | S | | | P | S | S | |
| 13 | [Counter sales](#13-counter-sales) | | | | | | | S | P | | |
| 14 | [Stock counts and dead stock](#14-stock-counts-and-dead-stock) | S | | | | | | P | S | S | |
| 15 | [Entries, payments and lettering](#15-entries-payments-and-lettering) | | S | | S | S | | S | S | P | |
| 16 | [Close, VAT and FEC](#16-close-vat-and-fec) | S | | | | | | | | P | |
| 17 | [Dashboards and reports](#17-dashboards-and-reports) | P | P | S | P | S | S | P | S | P | S |
| 18 | [Permissions, settings and activity log](#18-permissions-settings-and-activity-log) | S | | | | | | | | S | P |
| 19 | [Training, Miniature and Simulation](#19-training-miniature-and-simulation) | S | S | S | S | S | S | S | S | S | P |

## CRM

### 1. Customers and vehicles

One customer file for the whole group; each customer and each vehicle has a **Timeline** that gathers leads, quotes, orders, repair orders and invoices.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SP | Never lose a customer between two visits | Each lead is linked to a customer record | Share of **Open leads** that become orders (**Dashboard**) | `salesperson1.nantes` → **Customers** → a record → **Timeline** |
| SA | Greet the customer already knowing their car | The car is found, not created again, at each visit | Fewer disputes at handover (damage noted at check-in) | `service.advisor.nantes` → **Vehicles** → a record → **Service history** |
| DP | A customer known to every site | No duplicates between sites | One customer per person in **Customers** | Open a customer from two sites: it is the same record |

Mission: "A walk-in customer".

## Sales

### 2. Pipeline and quotes

The quote works out price, options, trade-in, finance, registration fees and margin. Above 5 % discount the sales manager approves; above 10 %, the dealer principal.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SP | The right quote in minutes, in front of the customer | Quotes are made in the DMS (**Quotes awaiting the customer**) | Leads turned into orders (**Open leads** and **Orders this month**) | `salesperson1.nantes` → **New lead** → **New quote** → discount > 5 % → **Save and ask for approval** |
| SM | Protect the margin without slowing the sale | **Discounts to approve** handled the same day | **Front-end margin** for the month; VN and VO gross margin in **Gross margin by department** | `sales.manager.nantes` → **Pipeline** → card waiting for approval → **Dealer view** → **Approve** |
| DP | Exceptional discounts come to them, and only those | Few requests, all traced | VN and VO gross margin holding month after month (**Gross margin by month**) | `dealer.principal` → **Dashboard** → discounts to approve |

Missions: "Protect the margin" (SM), "Sell a new car with a trade-in" (SP).

### 3. Orders, invoicing and delivery

**Customer signs the order** takes the car off sale, brings the trade-in into used-car stock and wins the lead, in a single operation. The invoice then posts its entries: sale, cost of sale, trade-in, finance, deposits.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SP | Deliver with nothing forgotten and no late payment | Each order goes through its four steps in the DMS | **Delivered this month**; no car handed over without a settled invoice | Order → **Invoice** → **Record payment** → **Hand over the vehicle** |
| SM | An order book under control | Orders kept current | **Orders not delivered** under control; **Back-end margin** | **Orders**, then **Dashboard** |
| ACC | No retyping of sales | No sales entry typed by hand | Sales entries generated at invoice time (**Journal entries**) | `accountant` → **Journal entries** → search the invoice number |
| DP | See finance and services margin, not just the car margin | — | **Front-end margin** and **Back-end margin** | **Dashboard** → the month's sales |

Missions: "Sell a new car with a trade-in", "Sell a used car".

### 4. Trade-ins and market price

The **Market price** (a simulated feed) returns comparable listings and a trade value, in the quote as well as when buying a used car.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SP | Offer a credible trade-in without calling the manager | Trade-ins valued with the market price | Quotes with a trade-in accepted (**Orders this month**) | Quote → trade-in → **Market price** → **Use as market value** |
| SM | Buy trade-ins and used cars at the right price | Purchase price compared with the market price | VO gross margin (**Gross margin by department**); fewer used cars in the "Warning" and "Critical" bands | **VO stock** → **Buy a used car** → **Market price** |

Missions: "Sell a new car with a trade-in", "Buy a used car".

### 5. VN stock, factory orders and OEM portal

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SM | Order the new cars that sell and follow factory lead times | Factory orders placed in the DMS | **VN ordered / in transit**; VN stock ageing | `sales.manager.nantes` → **VN stock** → **Factory order** → **OEM portal** → **Ship** → **Receive the vehicle** |
| SP | Promise the customer a realistic delivery date | The salesperson checks stock and open orders | Fewer late orders (**Orders not delivered**) | **VN stock** |
| ACC / DP | VN stock valued and reconciled with the books | — | **Stock value** (VN sub-ledger equal to account 371) | **Reports** → **Stock value** |

Mission: "Order from the factory".

### 6. VO stock, reconditioning and police register

A used car enters stock at its purchase price; its reconditioning costs (internal repair order, added costs) are added to its cost price; its age starts at intake.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SM | Turn the used-car stock | Prices reviewed by age (**Price history**) | **VO > 90 days**; **Stock ageing** bands (alerts at 60, 90 and 120 days) | **VO stock** → a car → **Reprice** |
| SVM | Fast, costed used-car reconditioning | Reconditioning done on internal repair orders | **Costs capitalised** on the car: the cost price is complete | **VO stock** → **Start reconditioning**; in the workshop, **Internal repair order**; then **Put on sale** |
| ACC | Correct used-car stock and an up-to-date police register | — | **Stock value** (account 372 equal to the VO sub-ledger); complete **Police register** | **Reports** → **Stock value**; **Police register** |
| DP | Less money tied up in used cars | — | Value of aged used-car stock (**Stock ageing**) | **Dashboard** |

Missions: "Buy a used car" (SM), "Prepare a used car" (SVM), "Sell a used car" (SP).

### 7. Used-car website and web leads

The **Website** shows live every used car on sale or reserved with a price. A test-drive request becomes a *Website* lead assigned to a salesperson; a "Sell your car" request reaches the sales manager with its estimate.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SM | Every web request handled, and used cars bought from private sellers | Web leads picked up; "Sell your car" followed by a purchase | Leads from the **Website** source won; used cars bought through **Buy this car** | **Website** → **Sell your car** → lead → **Buy this car** |
| SP | Answer an online buyer quickly | Web leads handled the same day | Web leads turned into orders | **Website** → advert → **Test drive** → lead → **New quote** |
| DP | Adverts always right, with no retyping | Prices and availability follow stock | No advert for a sold car; price cuts visible on the advert | Advert → **Open in the DMS** → **Reprice** → the old price is struck through |

## Workshop

### 8. Workshop planner and check-in

The workshop is open Monday to Saturday: no appointment on a Sunday.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SA | A full workshop without overload, a check-in without disputes | Visits booked by appointment (**Appointments today**); check-in recorded (mileage, damage, request) | **Productivity**: available hours are used | `service.advisor.nantes` → **Planner** → **Book an appointment** → **Check in** |
| SVM | See the week's workload in advance | Planner kept current | **Repair orders in progress** and **Appointments today** | **Planner** |

Mission: "From phone call to repair order".

### 9. Repair orders with several payers

Each job has its payer (customer, insurance, warranty, internal), which sets its labour rate (by default €95/h customer, €80/h warranty, €60/h internal). Extra work waits for the customer's approval before its parts leave stock.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SA | Sell more extra work, all approved by the customer | Extra work goes through **Approve** / **Decline** | **Awaiting customer approval** clears quickly; **Invoiced this month** | Repair order → **Add job** (additional work) → **Approve** |
| SVM | Invoice every finished repair order the same day | — | **Ready to invoice** low; workshop margin (**Gross margin by department**) | Repair order → **Quality check** → **Invoice** |
| ACC | One invoice per payer, each receivable on the right debtor | — | Customer, insurer and manufacturer receivables in **Receivables ageing** | Repair order with a customer job and an insurance job → two invoices |
| TEC | Know what to do and with which parts | Repair order read at the workstation | Parts issued at PMP on the repair order | `technician1.nantes` → **Repair orders** |

Missions: "Invoice and hand back" (SA), "Quality and productivity" (SVM).

### 10. Clocking, productivity and efficiency

Productivity = clocked time ÷ available time. Efficiency = billed time ÷ clocked time.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| TEC | Work recognised, with figures to back it | One clocking per job, every day | **My productivity** | `technician1.nantes` → **Clocking** → **Clock on** → **Clock off** → **Job done** |
| SVM | Sell the hours produced | Every technician clocks | Productivity and efficiency per technician (**Productivity**); **Efficiency this month** | `service.manager.nantes` → **Productivity** |
| DP | Compare the sites' workshops | — | **Workshop productivity** per site (**Dashboard**) | `dealer.principal` → site selector → **Dashboard** |

Missions: "Your job card" (TEC), "Quality and productivity" (SVM).

### 11. Manufacturer warranty

Each warranty job is invoiced to the manufacturer at the warranty rate and creates a warranty claim (paid at 45 days by default).

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| SVM | Every warranty job paid by the manufacturer | Claims sent within the week | **Open warranty claims** that do not age; claims with status **Paid** | `service.manager.nantes` → **Warranty** → **Warranty claims** |
| SA | Never forget to bill warranty | The **Warranty** payer is chosen when the job is opened | No warranty repair billed to the customer | Repair order → job with the **Warranty** payer → **Invoice** |
| ACC | A manufacturer receivable that is followed up | — | Manufacturer receivable in **Receivables ageing** | **Reports** → **Receivables ageing** |

Missions: "A warranty repair" (SA), "Warranty claims" (SVM).

## Parts

### 12. Parts purchasing

Every receipt and issue goes through at PMP. A receipt creates an invoice to receive; the supplier invoice clears it, and a variance above the tolerance waits for the parts manager's approval.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| PM | Never out of what sells, no overstock | Orders made from the **Suggestions** | **Items below min**; **Parts turnover** (turns a year, days of cover) | `parts.manager.nantes` → **Purchasing** → **Suggestions** → **Send order** → **Receive** |
| PM | Pay only for what was received, at the right price | Each supplier invoice matched to its receipt | **Invoices in variance** handled; **Supplier invoices due** | **New supplier invoice** → variance → **Approve and post** |
| SVM | Parts available when the repair order needs them | — | Repair orders held up for a part (to track with the customer) | **Stock** |
| ACC | Parts stock equal to the books | — | **Stock value** (account 373 equal to parts stock) | **Reports** → **Stock value** |

Mission: "Reorder before you run out".

### 13. Counter sales

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| PA | Serve a garage or a private buyer quickly at the right price | All counter sales go through the DMS | **Counter sales (month)** | `parts.advisor.nantes` → **Counter sales** → **New counter sale** |
| PM | Counter margin held per price class | Discounts applied per class (retail, trade) | **Counter margin (month)** | The parts manager's **Dashboard** |

Mission: "A garage at the counter".

### 14. Stock counts and dead stock

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| PM | Free the money sleeping in stock | Monthly review of **Obsolete stock** | **Obsolete items (12 months)** and their value | `parts.manager.nantes` → **Stock** → **Obsolete stock** |
| PM / PA | Correct stock without closing the store | Regular cycle counts | Fewer stock-count differences | **Inventory** → **New count** |
| ACC | Count differences approved and posted | Counts validated | **Stock value** with no difference | **Inventory** → sheet **Posted** |
| DP | Less capital tied up in parts | — | **Parts stock value**; days of cover | **Dashboard** |

Mission: "Dead stock".

## Accounting

### 15. Entries, payments and lettering

Each operation (sale, workshop invoice, parts receipt, payment) posts its entries in the same transaction. An entry is never erased: it is corrected with **Reverse** or a credit note.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| ACC | No retyping | Few manual OD entries (**New entry (OD)**) | Time freed from typing (to measure with the customer); every entry linked to its document | `accountant` → **Journal entries** |
| ACC | Receivables that come in | Payments allocated, accounts lettered | **Receivables ageing**: fewer overdue | **Customer & supplier ledgers** → an account → **Letter selected** |
| SM, SVM, SA, PM, PA | Get paid at the right moment | **Record payment** at delivery or at the counter | No car or repair order handed over without payment (individuals pay at delivery) | Order or repair order → **Record payment** |
| ACC | Correct without losing the trail | Corrections by reversal or credit note | No entry deleted; complete **Activity log** | An entry → **Reverse** |

Missions: "Get paid", "Pay a supplier", "Correct, never erase".

### 16. Close, VAT and FEC

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| ACC | A fast and safe monthly close | **Month-end checklist** followed every month | Time between month-end and **Locked on** (**Periods**) | `accountant` → **Periods** → **Month-end checklist** → **Lock period** |
| ACC | VAT declared without rework | **VAT return** produced from the DMS | **Difference with the VAT accounts** at zero | **Reports** → **VAT return** |
| ACC | A calm tax audit | **FEC export** produced from the DMS | FEC without rework | **Reports** → **FEC export** |
| DP | Final figures sooner | — | Period locked sooner; locking December also closes the fiscal year | **Periods** |

Mission: "Month-end".

## Management

### 17. Dashboards and reports

Each role has its dashboard. Its figures come from the same queries as the **Reports**, so they never contradict each other.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| DP | Run the group day by day | Weekly review held on DMS figures | **Gross margin by department**, **Gross margin by month** | `dealer.principal` → **Dashboard**; **Reports** → **P&L by department** |
| SM, SVM, PM | Run their business on figures the books confirm | The department head comments on their own widgets in meetings | The widgets of their dashboard (see the [cards](icp.md)) | Sign in with each manager account |
| ACC | A P&L by department without rework | — | **P&L by department** equal to the trial balance | **Reports** → **P&L by department** |
| SP, SA, TEC, PA | See their own contribution | — | **My units sold**, **My productivity**, the department's counters | Each account's **Dashboard** |

Mission: "Run the group".

## Administration

### 18. Permissions, settings and activity log

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| ADM | Everyone has their job's permissions, and no more | Matrix reviewed at each arrival and departure | Few Admin accounts; no shared accounts (**Users**) | `admin` → **Roles & permissions** |
| ADM / ACC | Answer "who did what?" in minutes | **Activity log** used during audits | Every action dated and attributed | **Activity log** |
| DP | Approvals at the right level | Approval thresholds known to the teams | Discounts approved by the right role | **Settings** |

## Enablement

### 19. Training, Miniature and Simulation

**Training** has each new hire do their job's missions on the demo data; **Behind the scenes** shows what each action wrote (invoice, entries, stock movements). The **Miniature** acts out a site's activity as an architect's model. **Simulation** runs days of activity.

| Persona | Customer outcome | Adoption | Value (where to read it) | Demo proof |
|---|---|---|---|---|
| ADM | New hires autonomous sooner | Each new hire finishes **Discover the dealership** and their track | Time to the first sale or first repair order done alone (to measure with the customer) | **Training** → **Start** |
| SM, SVM, PM | Train without spending their days on it | Missions replace part of the coaching at the workstation | Missions finished per team member | **Training** → a track → **Ask …** for a colleague's step |
| DP | Help everyone understand what their action costs or earns | — | Fewer input errors and corrections (**Reverse**, credit notes) | **Miniature** → **Live** → **Behind the scenes** |
| All | Understand the trade's vocabulary | — | — | **Training** → **Glossary** |

The CSM uses them too: see the [learning path](README.md#the-csms-learning-path).
