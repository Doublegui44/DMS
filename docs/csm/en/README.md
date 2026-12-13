# DMS CSM playbook

*[Version française](../fr/README.md)*

This playbook is for a CSM joining the DMS. It answers three questions: **who** the tool is for, **what each user wants to achieve**, and **how to support them all the way to value**. It relies on the simulator: each persona has a demo account, each outcome has a proof to replay.

## Contents

| Document | The question it answers |
|---|---|
| [ICP and personas](icp.md) | Which customer to target, who decides, and who are the ten jobs that use the DMS? |
| [Customer outcomes](outcomes.md) | What result does each job get from each feature, and how is it measured in the DMS? |
| [Success plan](success-plan.md) | How to choose outcomes at kickoff, follow adoption at 30, 60 and 90 days, and run the value review? |

## How to use it

| When | What to open |
|---|---|
| Before a first meeting | The contact's persona card: their goals, their KPIs, their discovery questions |
| During discovery | The card's pains and objections; the "demo proof" of the outcome that matters to them |
| At kickoff | The "trigger → outcomes" table, then the success plan |
| Every week | The health scorecard |
| Every quarter | The value review template |

## The CSM's learning path

The simulator is a complete dealer group with six months of history. You learn it like a new employee, by doing.

**Day 1: the demo.** Install the desktop app or run the app locally (see the [README](../../../README.md#run-locally)), then follow the [demo script](../../../README.md#demo-script-about-30-minutes) (about 30 minutes). It goes through a sale with a trade-in, a workshop visit, parts, a simulated week and the month-end close.

**Day 2: training.** Open **Training**, create your profile (**Start your training**), finish **Discover the dealership**, then do at least one mission per job:

| Persona | Track | Missions |
|---|---|---|
| Salesperson | **Salesperson** | "A walk-in customer", "Sell a new car with a trade-in", "Sell a used car" |
| Sales Manager | **Sales manager** | "Protect the margin", "Buy a used car", "Order from the factory" |
| Service Advisor | **Service advisor** | "From phone call to repair order", "Invoice and hand back", "A warranty repair" |
| Technician | **Technician** | "Your job card" |
| Service Manager | **Service manager** | "Quality and productivity", "Prepare a used car", "Warranty claims" |
| Parts Advisor | **Parts advisor** | "A garage at the counter" |
| Parts Manager | **Parts manager** | "Reorder before you run out", "Dead stock" |
| Accountant | **Accountant** | "Get paid", "Pay a supplier", "Correct, never erase", "Month-end" |
| Dealer Principal | **Dealer principal** | "Run the group" |

At each step, **Behind the scenes** shows what the action wrote: invoice, entries, stock movements. This is the heart of the value story: one action, all its consequences, in the same transaction. The **Glossary** explains the trade's vocabulary (VN, VO, RO, PMP, VAT on margin…).

**Day 3: watch the site live.** Open **Miniature** and **Replay a day**, then, as `admin@dms.test`, run a 7-day **Simulation** while the **Miniature** stays open in **Live** mode. Then go back to each persona's dashboard: the figures have moved.

**Days 4 and 5: own the outcomes.** Read the [persona cards](icp.md), then replay the "demo proof" of every P cell in the [matrix](outcomes.md#feature--persona-matrix). Prepare a two-minute pitch per persona: their pain, their outcome, the proof.

> A simulation moves the business date of the whole database. On a shared database, warn trainees in the middle of their training; the desktop app gives everyone their own copy, and **Demo → Reset demo…** resets it.

## Keeping these documents up to date

- Labels in **bold** are the app's: `messages/en.json`, and `messages/training/en.json` for training. When a screen or a button is renamed, update this playbook as you would the README's demo script.
- Each persona's permissions come from `src/modules/admin/domain/role-matrix.ts`, their widgets from `src/modules/reports/domain/dashboards.ts`, their missions from `src/modules/training/domain/tracks/`.
- French is the source version; this English version keeps the same sections, in the same order.
