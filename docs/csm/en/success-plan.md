# Success plan

[Contents](README.md) · [ICP and personas](icp.md) · [Customer outcomes](outcomes.md) · **Success plan**

This document turns the [personas](icp.md) and the [outcomes](outcomes.md) into hands-on customer success: whom to meet, which results to aim for, how to tell whether adoption is taking hold, and how to show the value to the sponsor.

## 1. Before the kickoff

**Map the account.** For each role in the [buying committee](icp.md#buying-committee-and-roles-in-the-account), put a name and a level of engagement.

| Role in the account | Name | Persona | Outcome that matters to them | Engagement (sponsor, champion, neutral, reluctant) |
|---|---|---|---|---|
| Economic sponsor | | Dealer Principal | | |
| Finance | | Accountant | | |
| Sales champion | | Sales Manager | | |
| Workshop champion | | Service Manager | | |
| Parts champion | | Parts Manager | | |
| Tool owner | | Admin | | |

**Prepare discovery.** Reread each contact's card: their discovery questions, common objections, and the "demo proof" to replay in front of them.

## 2. Kickoff: choose 3 to 5 outcomes

Start from the customer's buying trigger and propose the matching outcomes:

| Buying trigger | Outcomes to propose (numbers from [the matrix](outcomes.md#feature--persona-matrix)) |
|---|---|
| Margin is leaking | 2 (approved discounts), 6 (used cars that turn), 4 (trade-ins at the right price), 11 (warranty paid) |
| The close takes too long | 15 (no retyping), 16 (fast close), 12 and 14 (parts stock equal to the books) |
| Management is flying blind | 17 (dashboards), 10 (workshop productivity), 6 (used-car ageing) |
| The workshop does not earn enough | 10 (clocking, efficiency), 9 (extra work, repair orders invoiced the same day), 11 (warranty) |
| Parts stock is too heavy | 12 (min/max suggestions), 14 (dead stock) |
| Staff turnover is expensive | 19 (training new hires), 18 (right permissions) |
| The group is growing | 18 (permissions and settings per site), 17 (comparing sites), 19 (training) |

Each chosen outcome goes into the **success plan**:

| Outcome | Persona in charge | Value indicator | Proof screen | Baseline (first month) | Target | Due date |
|---|---|---|---|---|---|---|
| | | | | | | |

Rules:
- At least one outcome for the sponsor and one for each champion.
- A baseline read in the DMS in the first month, not an estimate.
- A target set by the customer themselves.
- One owner per outcome.

## 3. Onboarding: 30, 60, 90 days

The DMS covers every department in one database: all departments go live together, but each first sets up its actions, then its routines.

| Period | Goal | Sales | Workshop | Parts | Accounting | Management and admin |
|---|---|---|---|---|---|---|
| D0 – D30 | **The actions** | Every visit gives a lead; quotes made in the DMS; discount approval on | Appointments and check-in in the DMS; every technician clocks | Counter sales and receipts in the DMS; min/max on key items | Automatic entries checked; lettering up to date | Permissions reviewed; every user has finished **Discover the dealership** |
| D31 – D60 | **The routines** | Weekly review of **Stock ageing** and web leads | Daily review of **Ready to invoice**; monthly **Productivity** review | Daily order from the **Suggestions**; **Invoices in variance** every week | First close guided by the **Month-end checklist** | Weekly review on the **Dashboard** |
| D61 – D90 | **The value** | First measured change in margin and ageing | First measured change in efficiency and warranty | First measured change in turnover and dead stock | Close time measured | First value review with the sponsor |

## 4. Health scorecard

The DMS records **actions** in the **Activity log**, not pages viewed: adoption is measured by what users do, and by the counters that depend on it.

| Signal | Green | Red | Where to read it | Persona |
|---|---|---|---|---|
| Discounts to approve | Handled the same day | Waiting for several days | **Dashboard** | SM, DP |
| Used-car ageing | "Critical" band stable or falling | "Critical" band rising | **Stock ageing** | SM |
| Pipeline | Leads created at each visit | Quotes created on the day of the order | **Pipeline** | SP |
| Clocking | Consistent productivity for each technician | Productivity close to zero | **Productivity** | SVM, TEC |
| Finished repair orders | **Ready to invoice** low | **Ready to invoice** climbing | **Dashboard** | SVM, SA |
| Extra work | **Awaiting customer approval** clears | The list stays full | **Dashboard** | SA |
| Warranty | Recent claims | Old **Open warranty claims** | **Warranty** | SVM |
| Replenishment | **Items below min** low | Always high; orders made by hand | **Purchasing** | PM |
| Supplier invoices | **Invoices in variance** handled within the week | Variances piling up | **Dashboard** | PM |
| Dead stock | **Obsolete items (12 months)** falling | Rising | **Obsolete stock** | PM |
| Close | Period locked every month | Months behind or periods reopened | **Periods** | ACC |
| Stock | Sub-ledgers equal to the accounts | A difference shows | **Stock value** | ACC |
| Manual input | Few OD entries | Many OD entries | **Journal entries** | ACC |
| Usage | Every role acts every day | Silent roles | **Activity log** | ADM |
| Training | New hires finish their track | Tracks abandoned | **Training** | ADM |

An account is at risk when several red signals hit the same department, or when the sponsor no longer looks at the dashboard.

## 5. Value review (QBR)

Typical agenda, one hour with the sponsor and the champions:

1. **Goals**: the outcomes in the success plan, and why the customer chose them.
2. **Results**: one table per outcome.

   | Outcome | Persona | Baseline | Today | Proof screen | Comment |
   |---|---|---|---|---|---|
   | | | | | | |

3. **Adoption per department**: the health scorecard signals, green and red.
4. **What is left to win**: the P cells of the [matrix](outcomes.md#feature--persona-matrix) not covered yet.
5. **Action plan**: who does what, by when.

Tip: show the figures live in the DMS rather than as screenshots. The dashboard and the reports read the same queries as the books, so nobody can dispute the source.

## 6. Rehearse a proof in the simulator

1. Start from clean data: `npm run db:reset`, or in the desktop app **Demo → Reset demo…**.
2. Sign in with the persona's demo account (see their [card](icp.md)).
3. Follow the outcome's "Demo proof" column.
4. Show the downstream effect: **Journal entries** (with the accountant's account), **Stock value**, the dashboard, or **Behind the scenes** if the proof goes through a **Training** mission.
5. To show a trend rather than an action, run a week with **Simulation** (account `admin@dms.test`) and go back to the dashboard.
