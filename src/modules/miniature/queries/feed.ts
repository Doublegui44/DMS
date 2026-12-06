/**
 * Read side of the miniature dealership (D-092): a site's staff, its days, and what the DMS did on
 * a day (replay) or since a cursor (live), as scenes. Reads the audit log and the events of the
 * same transactions; writes nothing.
 */
import type { ServiceContext } from "@/lib/context";
import type { Tx } from "@/lib/db";
import { addDays, isoDate, toDateOnly } from "@/lib/dates";
import { NotFoundError } from "@/lib/errors";
import { getTransactionEffects, type StepEffects } from "@/modules/training";
import { isWorkshopOpen } from "@/modules/workshop";
import { dayEndScene, toScenes, type CastMember, type FeedAudit, type FeedEvent, type FeedRefs, type Scene, type SceneVehicle, type Slot } from "../domain/scenes";
import { scheduleDay } from "../domain/schedule";

export interface MiniatureSnapshot {
  bays: number;
  /** Cars in the workshop at the start of the day; `ready` ones wait outside. */
  ros: { roId: string; vehicle: SceneVehicle; ready: boolean }[];
  vn: SceneVehicle[];
  vo: SceneVehicle[];
}

export interface MiniatureDay {
  date: string;
  scenes: Scene[];
  snapshot: MiniatureSnapshot;
}

export interface MiniatureHome {
  site: { id: string; code: string; name: string } | null;
  cast: CastMember[];
  days: string[];
  businessDate: string;
  day: MiniatureDay | null;
}

export interface MiniatureLive {
  cursor: string;
  businessDate: string;
  scenes: Scene[];
  snapshot: MiniatureSnapshot | null;
}

const ROLE_SLOTS: Record<string, Slot> = {
  SALESPERSON: "SALESPERSON",
  SALES_MANAGER: "SALES_MANAGER",
  SERVICE_ADVISOR: "SERVICE_ADVISOR",
  SERVICE_MANAGER: "SERVICE_MANAGER",
  TECHNICIAN: "TECHNICIAN",
  PARTS_ADVISOR: "PARTS_ADVISOR",
  PARTS_MANAGER: "PARTS_MANAGER",
  ACCOUNTANT: "ACCOUNTANT",
  DEALER_PRINCIPAL: "DEALER_PRINCIPAL",
};
/** Group-wide jobs that have a desk at every site. */
const GROUP_SLOTS = new Set<Slot>(["ACCOUNTANT", "DEALER_PRINCIPAL"]);
/** Desks per job in the diorama; extra holders are played by the first ones. */
const SEATS: Partial<Record<Slot, number>> = { SALESPERSON: 3, TECHNICIAN: 4 };
const LOT_SIZE = 10;
const WORKSHOP_CARS = 8;
/** Live polls look back this far, so a long transaction committed late is not missed. */
const LIVE_OVERLAP_MS = 30_000;
const LIVE_LIMIT = 400;

function requireSite(ctx: ServiceContext): string | null {
  ctx.require("dashboard", "view");
  return ctx.siteId;
}

/** The site's staff, one figure per person, ranked within each job. */
export async function getMiniatureCast(ctx: ServiceContext): Promise<CastMember[]> {
  const siteId = requireSite(ctx);
  if (!siteId) return [];
  return loadCast(ctx.tx, siteId);
}

async function loadCast(tx: Tx, siteId: string): Promise<CastMember[]> {
  const [grants, technicians] = await Promise.all([
    tx.userRole.findMany({
      where: { user: { active: true }, OR: [{ siteId }, { siteId: null }] },
      include: { role: { select: { key: true } }, user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { user: { email: "asc" } },
    }),
    tx.technician.findMany({ where: { siteId, active: true }, include: { user: { select: { id: true, firstName: true, lastName: true, email: true, active: true } } } }),
  ]);
  const people = new Map<string, { id: string; name: string; email: string; slot: Slot }>();
  const add = (u: { id: string; firstName: string; lastName: string; email: string }, slot: Slot) => {
    if (!people.has(u.id)) people.set(u.id, { id: u.id, name: `${u.firstName} ${u.lastName}`, email: u.email, slot });
  };
  for (const t of technicians) if (t.user.active) add(t.user, "TECHNICIAN");
  for (const g of grants) {
    const slot = ROLE_SLOTS[g.role.key];
    if (!slot) continue;
    if (g.siteId === null && !GROUP_SLOTS.has(slot)) continue;
    add(g.user, slot);
  }
  const counts = new Map<Slot, number>();
  return [...people.values()]
    .sort((a, b) => a.email.localeCompare(b.email))
    .flatMap((p) => {
      const index = counts.get(p.slot) ?? 0;
      if (index >= (SEATS[p.slot] ?? 1)) return [];
      counts.set(p.slot, index + 1);
      return [{ id: p.id, name: p.name, slot: p.slot, index }];
    });
}

/** Business dates with activity at the site, latest first. */
export async function getMiniatureDays(ctx: ServiceContext, take = 90): Promise<string[]> {
  const siteId = requireSite(ctx);
  if (!siteId) return [];
  const rows = await ctx.tx.auditLog.groupBy({ by: ["businessDate"], where: { siteId }, orderBy: { businessDate: "desc" }, take });
  return rows.map((r) => isoDate(r.businessDate));
}

const vehicleSelect = { id: true, make: true, model: true, colour: true, stockType: true } as const;
type VehicleRow = { id: string; make: string; model: string; colour: string | null; stockType: "VN" | "VO" | "NONE" };
const toVehicle = (v: VehicleRow): SceneVehicle => ({ id: v.id, label: `${v.make} ${v.model}`, colour: v.colour, stockType: v.stockType });

const ids = (xs: (string | null | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))];

/** The records the rows point at: repair orders, deals, counter sales and their cars. */
async function loadRefs(tx: Tx, audits: FeedAudit[], events: FeedEvent[]): Promise<FeedRefs> {
  const of = (type: string) => ids(audits.filter((a) => a.entityType === type).map((a) => a.entityId));
  const [ros, leads, quotes, orders, counters] = await Promise.all([
    tx.repairOrder.findMany({ where: { id: { in: of("RepairOrder") } }, select: { id: true, number: true, advisorId: true, vehicleId: true, customerId: true, kind: true } }),
    tx.lead.findMany({ where: { id: { in: of("Lead") } }, select: { id: true, number: true, salespersonId: true, customerId: true } }),
    tx.quote.findMany({ where: { id: { in: of("Quote") } }, select: { id: true, number: true, salespersonId: true, customerId: true, vehicleId: true } }),
    tx.salesOrder.findMany({ where: { id: { in: of("SalesOrder") } }, select: { id: true, number: true, salespersonId: true, customerId: true, vehicleId: true } }),
    tx.counterSale.findMany({ where: { id: { in: of("CounterSale") } }, select: { id: true, number: true, customerId: true } }),
  ]);
  const vehicleIds = ids([
    ...ros.map((r) => r.vehicleId),
    ...quotes.map((q) => q.vehicleId),
    ...orders.map((o) => o.vehicleId),
    ...of("Vehicle"),
    ...events.map((e) => (typeof e.payload.vehicleId === "string" ? e.payload.vehicleId : null)),
  ]);
  const vehicles = await tx.vehicle.findMany({ where: { id: { in: vehicleIds } }, select: vehicleSelect });
  return {
    ros: Object.fromEntries(ros.map((r) => [r.id, { number: r.number, advisorId: r.advisorId, vehicleId: r.vehicleId, customerId: r.customerId, internal: r.kind === "INTERNAL" }])),
    deals: Object.fromEntries([
      ...leads.map((l) => [l.id, { number: l.number, salespersonId: l.salespersonId, vehicleId: null, customerId: l.customerId }] as const),
      ...quotes.map((q) => [q.id, { number: q.number, salespersonId: q.salespersonId, vehicleId: q.vehicleId, customerId: q.customerId }] as const),
      ...orders.map((o) => [o.id, { number: o.number, salespersonId: o.salespersonId, vehicleId: o.vehicleId, customerId: o.customerId }] as const),
    ]),
    counterSales: Object.fromEntries(counters.map((c) => [c.id, { number: c.number, customerId: c.customerId }])),
    vehicles: Object.fromEntries(vehicles.map((v) => [v.id, toVehicle(v)])),
  };
}

const auditSelect = { id: true, at: true, txId: true, userId: true, action: true, entityType: true, entityId: true, before: true, after: true } as const;

type AuditRow = { id: string; at: Date; txId: bigint | null; userId: string | null; action: string; entityType: string; entityId: string; before: unknown; after: unknown };
const asObject = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const toFeedAudit = (a: AuditRow): FeedAudit => ({
  id: a.id,
  at: a.at.toISOString(),
  txId: a.txId?.toString() ?? null,
  userId: a.userId,
  action: a.action,
  entityType: a.entityType,
  entityId: a.entityId,
  before: asObject(a.before),
  after: asObject(a.after),
});

/** Audit rows → scenes, with the events of their transactions; links the viewer cannot open are dropped. */
async function buildScenes(ctx: ServiceContext, siteId: string, rows: AuditRow[], cast: CastMember[]): Promise<Scene[]> {
  const audits = rows.map(toFeedAudit);
  const txIds = ids(audits.map((a) => a.txId)).map((t) => BigInt(t));
  const eventRows = txIds.length
    ? await ctx.tx.domainEvent.findMany({ where: { txId: { in: txIds } }, select: { id: true, txId: true, type: true, aggregateType: true, aggregateId: true, payload: true }, orderBy: { createdAt: "asc" } })
    : [];
  const events: FeedEvent[] = eventRows.map((e) => ({ ...e, txId: e.txId?.toString() ?? null, payload: asObject(e.payload) ?? {} }));
  const refs = await loadRefs(ctx.tx, audits, events);
  return toScenes(audits, events, refs, cast).map((s) => (s.link && !ctx.can(s.link.resource, "view", siteId) ? { ...s, link: null } : s));
}

/** Cars on the site when `date` opens: stock in the lots, open repair orders in the workshop. */
async function snapshotAt(tx: Tx, siteId: string, date: Date): Promise<MiniatureSnapshot> {
  const [bays, ros, stock] = await Promise.all([
    tx.workshopBay.count({ where: { siteId, active: true } }),
    tx.repairOrder.findMany({
      where: {
        siteId,
        openedOn: { lt: date },
        AND: [{ OR: [{ closedOn: null }, { closedOn: { gte: date } }] }, { OR: [{ cancelledOn: null }, { cancelledOn: { gte: date } }] }],
      },
      select: { id: true, readyOn: true, vehicle: { select: vehicleSelect } },
      orderBy: { openedOn: "desc" },
      take: WORKSHOP_CARS,
    }),
    tx.vehicle.findMany({
      where: { siteId, stockType: { in: ["VN", "VO"] }, stockInDate: { lt: date } },
      select: { ...vehicleSelect, stockInDate: true },
      orderBy: { stockInDate: "desc" },
    }),
  ]);
  const gone = stock.length
    ? await tx.domainEvent.findMany({
        where: { type: "VehicleStockMoved", aggregateId: { in: stock.map((v) => v.id) }, businessDate: { lt: date }, payload: { path: ["movement"], equals: "OUT" } },
        select: { aggregateId: true },
      })
    : [];
  const out = new Set([...gone.map((g) => g.aggregateId), ...ros.map((r) => r.vehicle.id)]);
  const inStock = stock.filter((v) => !out.has(v.id));
  return {
    bays,
    ros: ros.map((r) => ({ roId: r.id, vehicle: toVehicle(r.vehicle), ready: !!r.readyOn && r.readyOn < date })),
    vn: inStock.filter((v) => v.stockType === "VN").slice(0, LOT_SIZE).map(toVehicle),
    vo: inStock.filter((v) => v.stockType === "VO").slice(0, LOT_SIZE).map(toVehicle),
  };
}

/** One past (or the current) business day at the site, scheduled over opening hours. */
export async function getMiniatureDay(ctx: ServiceContext, dateIso: string): Promise<MiniatureDay | null> {
  const siteId = requireSite(ctx);
  if (!siteId) return null;
  const date = toDateOnly(dateIso);
  const cast = await loadCast(ctx.tx, siteId);
  const [rows, dayEnd, snapshot] = await Promise.all([
    ctx.tx.auditLog.findMany({ where: { siteId, businessDate: date }, select: auditSelect, orderBy: [{ at: "asc" }, { id: "asc" }] }),
    ctx.tx.domainEvent.findFirst({ where: { type: "BusinessDayAdvanced", businessDate: date }, select: { id: true, createdAt: true }, orderBy: { createdAt: "desc" } }),
    snapshotAt(ctx.tx, siteId, date),
  ]);
  const scenes = await buildScenes(ctx, siteId, rows, cast);
  if (dayEnd) scenes.push(dayEndScene(dayEnd.id, dayEnd.createdAt.toISOString()));
  return { date: isoDate(date), scenes: scheduleDay(scenes), snapshot };
}

/** What the screen needs to open: the staff, the days, and the last finished day to replay. */
export async function getMiniatureHome(ctx: ServiceContext): Promise<MiniatureHome> {
  const siteId = requireSite(ctx);
  const businessDate = isoDate(ctx.businessDate);
  if (!siteId) return { site: null, cast: [], days: [], businessDate, day: null };
  const [site, cast, days] = await Promise.all([
    ctx.tx.site.findUnique({ where: { id: siteId }, select: { id: true, code: true, name: true } }),
    loadCast(ctx.tx, siteId),
    getMiniatureDays(ctx),
  ]);
  // The last finished day the dealership was open: after a Sunday (D-088) a Monday replays Saturday.
  const past = days.filter((d) => d < businessDate);
  const replay = past.find((d) => isWorkshopOpen(new Date(`${d}T00:00:00Z`))) ?? past[0] ?? days[0];
  return { site, cast, days, businessDate, day: replay ? await getMiniatureDay(ctx, replay) : null };
}

/**
 * Live feed: the scenes written since `cursor` (an ISO time). Without a cursor, returns the current
 * cars and a cursor at the latest row, so only what happens from now on is acted. Polls look back
 * `LIVE_OVERLAP_MS`; the screen drops scenes it has already played.
 */
export async function getMiniatureSince(ctx: ServiceContext, cursor: string | null): Promise<MiniatureLive> {
  const siteId = requireSite(ctx);
  const businessDate = isoDate(ctx.businessDate);
  if (!siteId) return { cursor: cursor ?? new Date(0).toISOString(), businessDate, scenes: [], snapshot: null };
  if (!cursor) {
    const [latest, snapshot] = await Promise.all([
      ctx.tx.auditLog.findFirst({ where: { siteId }, orderBy: { at: "desc" }, select: { at: true } }),
      snapshotAt(ctx.tx, siteId, addDays(ctx.businessDate, 1)),
    ]);
    return { cursor: (latest?.at ?? new Date(0)).toISOString(), businessDate, scenes: [], snapshot };
  }
  const from = new Date(cursor);
  const since = new Date(from.getTime() - LIVE_OVERLAP_MS);
  const cast = await loadCast(ctx.tx, siteId);
  // New rows page strictly after the cursor, so it always moves on, even in a simulator burst.
  // The look-back only re-reads the window before it, for transactions that committed late.
  const [fresh, late, dayEnds] = await Promise.all([
    ctx.tx.auditLog.findMany({ where: { siteId, at: { gt: from } }, select: auditSelect, orderBy: [{ at: "asc" }, { id: "asc" }], take: LIVE_LIMIT }),
    ctx.tx.auditLog.findMany({ where: { siteId, at: { gt: since, lte: from } }, select: auditSelect, orderBy: [{ at: "desc" }, { id: "desc" }], take: LIVE_LIMIT }),
    ctx.tx.domainEvent.findMany({ where: { type: "BusinessDayAdvanced", createdAt: { gt: since } }, select: { id: true, createdAt: true }, orderBy: { createdAt: "asc" } }),
  ]);
  // A full page may end inside a transaction: leave that one whole for the next poll.
  let page = fresh;
  if (fresh.length === LIVE_LIMIT) {
    const lastTx = fresh[fresh.length - 1].txId;
    const trimmed = lastTx === null ? fresh : fresh.filter((r) => r.txId !== lastTx);
    if (trimmed.length) page = trimmed;
  }
  const scenes = await buildScenes(ctx, siteId, [...late.reverse(), ...page], cast);
  for (const d of dayEnds) scenes.push(dayEndScene(d.id, d.createdAt.toISOString()));
  scenes.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const newest = page.reduce((m, r) => (r.at > m ? r.at : m), from);
  return { cursor: newest.toISOString(), businessDate, scenes, snapshot: null };
}

/** Behind the scenes of one scene: what its command wrote (D-090), for a transaction of this site. */
export async function getMiniatureEffects(ctx: ServiceContext, txId: string): Promise<StepEffects> {
  const siteId = requireSite(ctx);
  if (!/^\d+$/.test(txId)) throw new NotFoundError("Transaction", txId);
  const row = siteId ? await ctx.tx.auditLog.findFirst({ where: { txId: BigInt(txId), siteId }, select: { id: true } }) : null;
  if (!row) throw new NotFoundError("Transaction", txId);
  return getTransactionEffects(ctx, BigInt(txId));
}
