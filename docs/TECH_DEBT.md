# DMS Simulator — Technical debt

Audit of 2026-12-06, at commit `733fd02` (Phase 14 built, 27 commits since 2026-11-18).

## Where things stand

The codebase is young and clean. Most of the debt is in what surrounds the code, not in the code itself.

- `tsc --noEmit` and ESLint pass with no warnings. There is no `any`, no `@ts-ignore` and no TODO or FIXME, and there are 4 `eslint-disable` lines.
- Module boundaries are enforced by lint (`no-restricted-imports`), and so is the no-wall-clock rule. No module reaches into another's internals.
- Vitest: 30 files and 379 tests pass in 58 s. The last three CI runs are green (~9–10 min each).
- Guard tests already catch drift: i18n keys, the curriculum's targets, the miniature's audit actions, and the menu derived from the role matrix.

So most of the items below are about **time** (the dates tests run on, the year end, library majors) and **change amplification** (one feature has to be written in several places).

## Progress

- **Done on 2026-12-06 (D-094):** items 1, 2, 4, 6 and 13.
  - Item 1: `SEED_TODAY` and the weekly `Calendar` workflow.
  - Item 2: `npm audit fix`. Production advisories went from 14 (3 critical) to 7 (none critical); what remains needs majors (item 11).
  - Item 13: the catch-all route stays as a bare in-shell 404.
- **Done on 2026-12-06 (D-095):** item 3. Locking December closes the year (one entry per site into 120000/129000), reopening reverses it, the reports leave the close out, and the FEC opens each year with its à-nouveaux.
- **Done on 2026-12-06:** item 5. `ARCHITECTURE.md` describes the system as built (simulation, training, the miniature, the desktop app, the year end, events and handlers taken from the code); the drifted ERDs became a model index pointing at `schema.prisma`. `CLAUDE.md` keeps its summary and links to it.
- **Checked with item 1:** the whole e2e suite (39 tests) passes when seeded on 2 Jan 2027, across the 2026/2027 fiscal years. So the year boundary does not break anything the tests cover. Item 3 stays open as a gap in the books (no closing entry, no opening balances in the 2027 FEC), not as something that crashes.

## Scoring

Priority = (Impact + Risk) × (6 − Effort). Each is scored from 1 to 5. Effort: 1 = under half a day, 2 = about a day, 3 = 2–3 days, 4 = about a week, 5 = more than a week.

| # | Item | Category | Impact | Risk | Effort | Priority |
|---|------|----------|:-:|:-:|:-:|:-:|
| 1 | Seed and tests depend on the real date | Test | 3 | 5 | 2 | **32** |
| 2 | Security fixes available without a major bump | Dependency | 2 | 4 | 1 | **30** |
| 3 | No fiscal year end; the first one is on 1 Jan 2027 | Architecture | 3 | 4 | 3 | **21** |
| 4 | The desktop package is not checked in CI | Infrastructure | 2 | 2 | 1 | **20** |
| 5 | `ARCHITECTURE.md` stopped at the Phase 0 plan | Documentation | 3 | 2 | 2 | **20** |
| 6 | Workshop job templates copied between the seed and the simulator | Code | 2 | 2 | 1 | **20** |
| 7 | CSV export columns defined apart from the list columns | Code | 3 | 2 | 3 | 15 |
| 8 | e2e specs depend on their order, on one shared database | Test | 3 | 2 | 3 | 15 |
| 9 | Prettier is installed but never applied | Code | 2 | 1 | 1 | 15 |
| 10 | Business arithmetic and type casts in the UI layer | Code | 1 | 2 | 1 | 15 |
| 11 | Library majors behind (Next, Prisma, Zod, Vitest, ESLint) | Dependency | 3 | 3 | 4 | 12 |
| 12 | Unsigned installers; the Windows hand test is still open | Infrastructure | 2 | 2 | 3 | 12 |
| 13 | Unused dependencies and the dead placeholder route | Code | 1 | 1 | 1 | 10 |
| 14 | Two generators of the same activity: seed and simulator | Architecture | 3 | 2 | 5 | 6 |

## Items

### 1. Seed and tests depend on the real date — priority 32, ~1 day
**What.** `prisma/seed/index.ts` takes `lastWorkshopDay(localToday())` and offers no override. The e2e database, CI and the desktop dump therefore all start from the day they happen to run. Behaviour that depends on the day (no Sunday bookings, reorders on Mondays, Friday supplier payments, the last finished month, the year end) only gets tested when the calendar happens to land on it.
**Evidence.** CI failed twice on Sunday 29 Nov (Flow 3 timed out, Flow 7 found no check-in). Both failures were fixed afterwards by D-088.
**Fix.** Read an optional `SEED_TODAY=YYYY-MM-DD` in the seed, with the same rule as today: a Sunday becomes Saturday. Add a scheduled CI job (for example weekly) that runs Vitest and e2e on a fixed set of dates: a Sunday, a Monday, the 1st of a month, and 2 January. Pass the variable through `scripts/e2e-server.sh`.
**Why it matters.** A demo or a training session can break on a particular day of the week in front of an audience. This also gives a way to test item 3 before 1 January.

### 2. Security fixes available without a major bump — priority 30, ~1 hour
**What.** `npm audit` reports 20 advisories (5 critical, 6 high). Several of them can be fixed within the current ranges:
- `next-auth` 5.0.0-beta.29 → beta.32 (`@auth/core` advisories, including auth checks that fail open after a configuration error; the email ones do not apply, since there is no email provider).
- `cross-spawn`, `minimatch`, and `ts-morph` under `shadcn`.
**Fix.** Run `npm audit fix` without `--force`, then typecheck, Vitest and e2e. The remaining highs need majors (item 11).
**Related.** `shadcn` is a runtime dependency only so that `globals.css` can `@import "shadcn/tailwind.css"`. That brings its CLI tree (ts-morph, dotenvx, cross-spawn) into production dependencies. The CSS is resolved at build time, so it can probably move to `devDependencies`. Check that the standalone and desktop builds still work.
**Why it matters.** The repository is public and installers are published. Advisories are the first thing a reviewer or a prospective user sees.

### 3. No fiscal year end; the first one is on 1 Jan 2027 — priority 21, 2–3 days
**What.** Periods are created on demand (`ensurePeriods`), so postings cross a year boundary without trouble. But nothing closes a year: class 6/7 accounts are never carried into the result, `110000 Report à nouveau` is never used, and `postOpeningBalances` is called only by the seed. `getFecExport(ctx, 2027)` will contain the 2027 entries with no opening balances. The seed's six-month window has always fallen within 2026. From 1 January, every seed, CI run and desktop dump will span two fiscal years for the first time.
**Fix.** First, use item 1 to run the seed and the suites with `SEED_TODAY=2027-01-04` and see what actually breaks. Then add a year-end close: a closing entry (result to 120/129), an opening entry for the new year (à-nouveaux, which the FEC expects), a period checklist step, and the seed closing 2026 when its window crosses it. Log it as a decision.
**Why it matters.** The product promises that every action has its accounting effects. An accountant trainee (Phase 13) or a demo of the FEC in January would show books that don't open. That would hurt the product's credibility on exactly the point it sells.

### 4. The desktop package is not checked in CI — priority 20, ~30 min
**What.** `desktop/` is excluded from the root `tsconfig` and from ESLint. Its own `npm run typecheck` passes today, but it only runs by hand. `desktop.yml` runs only on a `v*` tag or on demand. `desktop/src/main.ts` (433 lines) can therefore break unnoticed until release day.
**Fix.** Add a job to `ci.yml` that runs `cd desktop && npm ci && npm run typecheck` (with `paths` filters if it costs too much). Optionally, extend ESLint to `desktop/src`.

### 5. `ARCHITECTURE.md` stopped at the Phase 0 plan — priority 20, ~1 day
**What.** Its 1,141 lines never mention the miniature or the desktop app, and mention training once. The working architecture is now the "big picture" section of `CLAUDE.md`, which is dense and growing with every phase.
**Fix.** Decide which document is canonical. Suggestion: move the module-by-module "big picture" into `ARCHITECTURE.md` (sections for simulation, training, the miniature and the desktop), replace the ERDs that have drifted with pointers to `schema.prisma`, and keep `CLAUDE.md` to commands, conventions and links.
**Why it matters.** Onboarding, both for a person and for an agent. An agent that reads an outdated ERD gets wrong answers.

### 6. Workshop job templates copied between the seed and the simulator — priority 20, ~30 min
**What.** `prisma/seed/workshop.ts` (`JOBS`, `WARRANTY_JOBS`, `RECONDITIONING`) and `src/modules/simulation/domain/templates.ts` (`JOB_TEMPLATES`, `WARRANTY_TEMPLATES`, `RECONDITIONING_TEMPLATES`) hold the same three lists, with the comment "keep the two in step" (D-074). They are still identical today.
**Fix.** Have the seed import them from `@/modules/simulation`. The data is the same, so the seeded figures should not move. Check them with an unchanged trial balance after `db:reset`.

### 7. CSV export columns defined apart from the list columns — priority 15, 1–2 days
**What.** `src/app/api/export/[entity]/route.ts` (711 lines) defines the CSV columns of every list again, apart from the pages that define the on-screen columns. A column added to a screen silently stays out of its export, and every module's lists funnel through this one file.
**Fix.** Give each list one column definition, next to its query (key, header, and a function for both the cell and the CSV value), used by both the page and the exporter. Migrate one list at a time, when it is next touched.

### 8. e2e specs depend on their order, on one shared database — priority 15, 1–2 days
**What.** One worker and one seeded `dms_e2e`. `zz-simulation.spec.ts` must run last because it moves the clock, and `close.spec.ts` locks a month. The position of a new spec matters, and a failure can cascade into the specs after it.
**Fix.** Reuse the desktop dump tooling (`build:dump`, restore in ~1 s). Dump `dms_e2e` once after the seed, then restore it in a per-spec `beforeAll`. Specs become independent, and could later run on several workers with one database each.

### 9. Prettier is installed but never applied — priority 15, ~1 hour
**What.** There is `npm run format` but no config, and 353 of the 367 files in `src` don't match Prettier's defaults (225 would still change at `printWidth: 160`). CI doesn't check it.
**Fix.** Either remove Prettier, or add a `.prettierrc` close to the current style, format everything in one commit while no branch is open, add it to `.git-blame-ignore-revs`, and add `prettier --check` to CI.

### 10. Business arithmetic and type casts in the UI layer — priority 15, 2–3 hours
**What.** The amount due (`totalInclVatCents - paidCents`, and similar) is recomputed in about five pages and components, although the rule is that business logic lives in `domain/`. Five server actions also cast `formDataToObject(fd) as unknown as XInput`. This is safe at run time because the services parse with Zod, but the cast hides a renamed field from the compiler.
**Fix.** Return `dueCents` from the queries. Type `formDataToObject` as `Record<string, unknown>` and let services accept `unknown` input.

### 11. Library majors behind — priority 12, 1–2 weeks in all
**What.** D-014 pinned these majors on purpose: Next 15.5 (16 is out), Prisma 6 (7.10), Zod 3 (4.6), Vitest 3 (5.1), ESLint 9 (10), TanStack Table 8 (9). `@hookform/resolvers` is unused (item 13). `next-auth` 5 is still a beta. The remaining high advisories (PostCSS bundled in Next, Zod's memory exhaustion, `@prisma/config`) are only fixed in the new majors. They are build-time or low exposure for a local demo app.
**Fix.** One major per commit, each with the full suite green and a D-014 update. Suggested order:
1. Next 16 with `eslint-config-next` 16 (clears the PostCSS advisories). Check the standalone build and the pdfkit tracing.
2. Vitest 5.
3. Zod 4 (touches `parseInput` and how field errors are mapped).
4. Prisma 7 (driver adapters; touches `lib/db.ts`, the raw SQL, the desktop server and its dump).

Leave TanStack 9 and TypeScript 7 until they are needed.
**Why it matters.** Each major left behind makes the next one more expensive, and security fixes stop reaching the old lines.

### 12. Unsigned installers; the Windows hand test is still open — priority 12, ~1 day + cost
**What.** Already decided (Phase 12): ad-hoc macOS signing and SmartScreen on Windows. Every new user goes through an "Open Anyway" step. No release (v0.1.0, v0.2.0) has yet been tried by hand on a Windows PC; both pass the smoke tests on Windows in CI.
**Fix.** Do the Windows hand test, the one open Phase 12 item. Sign when demos go beyond friendly users: an Apple Developer ID ($99 a year) and Microsoft Trusted Signing (about $10 a month).

### 13. Unused dependencies and the dead placeholder route — priority 10, ~1 hour
**What.**
- Never imported: `clsx` and `tailwind-merge` (replaced by `cn`), `date-fns`, `react-hook-form`, `@hookform/resolvers`, `dotenv-cli`, and `@vitest/coverage-v8` (no coverage script).
- Every phase is now built, so no `NavItem` has a `phase`. As a result, `src/app/(app)/[...placeholder]/page.tsx`, `NavItem.phase` and the `common.comingSoon*` strings are dead.
**Fix.** Remove them, or wire up `vitest --coverage` if coverage is wanted. Fewer packages to audit and install.

### 14. Two generators of the same activity: seed and simulator — priority 6, more than a week (not now)
**What.** D-074 kept the seed's history generators (`prisma/seed/*.ts`, ~3,000 lines) apart from the simulator's desks (`modules/simulation/services`, ~1,600 lines). A new business flow is written in the service, then in the seed, the simulator, a miniature `RULES` entry, possibly a training track, two languages, the export route and the README. The guard tests catch some of this, but not the seed/simulator gap.
**Fix.** Don't converge them now: it would change every seeded figure, and the e2e flows assert on those figures. Instead, keep the shared data in one place (item 6 is the first step), and add to the "How to add a feature" pattern in `CLAUDE.md` the checklist of places a new flow touches.

## Remediation plan alongside feature work

**Now, before 1 January (about 2 days).** Items 1, 2, 4, 6 and 13. These are cheap and mostly mechanical. Item 1 is what makes item 3 testable. Run the suites with `SEED_TODAY=2027-01-04` before the calendar does it for you.

**With the next feature work (about 1 week, spread out).**
- Item 3 (year end) as a small feature of its own, with a decision entry.
- Item 5 (the architecture doc) at the next phase's documentation step.
- Item 9 (decide about Prettier).
- Item 10 on the pages you are already touching.
- Item 12: the Windows hand test when a PC is at hand.

**Upgrade track, one major at a time (1–2 weeks in all, between phases).** Item 11, in the order above, one commit and one D-014 update each.

**When it starts to hurt.**
- Item 7: when a list's export next disagrees with its screen.
- Item 8: when the e2e suite next grows or flakes.
- Item 12: signing, before demos to outside users.
- Item 14: only if the seed is ever rebuilt.

## Accepted as is

- The simulation's background job lives in memory (D-079). That is right for a single-process demo and for the desktop app.
- e2e runs on one worker, ~9–10 min in CI. That is acceptable until item 8 is done.
