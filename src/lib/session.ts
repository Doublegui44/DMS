import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
// Registers every module's domain-event handlers before any command runs (D-031).
import "@/modules/register";
import { getUiLocale } from "@/i18n/current";
import { translateActionResult } from "@/i18n/server-messages";
import { db } from "./db";
import { loadActor } from "./actor";
import { runCommand, runQuery, type Actor, type CommandOptions, type ServiceContext } from "./context";
import { ForbiddenError, NotFoundError, toActionError, type ActionResult } from "./errors";
import { can, type Action } from "./rbac";

export const SITE_COOKIE = "dms_site";

export interface RequestContext {
  actor: Actor;
  siteId: string | null;
  sites: { id: string; code: string; name: string }[];
}

/** Current user + active site, or redirect to /login. Cached per request. */
export const getRequestContext = cache(async (): Promise<RequestContext> => {
  await getUiLocale(); // sets the number/date locale of this request
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const actor = await loadActor(session.user.id);
  if (!actor) redirect("/login");
  const sites = await db.site.findMany({
    where: actor.siteIds === "ALL" ? {} : { id: { in: actor.siteIds } },
    select: { id: true, code: true, name: true },
    orderBy: { name: "asc" },
  });
  const cookieSite = (await cookies()).get(SITE_COOKIE)?.value;
  const siteId = sites.find((s) => s.id === cookieSite)?.id ?? sites[0]?.id ?? null;
  return { actor, siteId, sites };
});

/** Run a read query as the current user. A record that does not exist shows the not-found page (404). */
export async function query<T>(fn: (ctx: ServiceContext) => Promise<T>, permission?: CommandOptions["permission"]) {
  const { actor, siteId } = await getRequestContext();
  try {
    return await runQuery({ actor, siteId, permission }, fn);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/forbidden");
    if (err instanceof NotFoundError) notFound();
    throw err;
  }
}

/** Run a command as the current user and convert errors into an ActionResult. */
export async function command<T>(
  fn: (ctx: ServiceContext) => Promise<T>,
  permission?: CommandOptions["permission"],
): Promise<ActionResult<T>> {
  try {
    const { actor, siteId } = await getRequestContext();
    const data = await runCommand({ actor, siteId, permission }, fn);
    return { ok: true, data };
  } catch (err) {
    // Let Next.js redirects/notFound propagate.
    if (err && typeof err === "object" && "digest" in err) throw err;
    return translateActionResult(toActionError(err), await getUiLocale());
  }
}

/**
 * Run, as the current user, a service that opens its own transactions (the simulation runner,
 * one transaction per business step) and convert errors into an ActionResult.
 */
export async function longCommand<T>(fn: (actor: Actor) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const { actor } = await getRequestContext();
    return { ok: true, data: await fn(actor) };
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) throw err;
    return translateActionResult(toActionError(err), await getUiLocale());
  }
}

/**
 * Run a command as an integration (the group's website, D-096) on behalf of the signed-in user, who
 * must pass `gate`. The integration's own grants then decide what the command may do, whatever the
 * user's sites: a Nantes salesperson can send an enquiry about an Angers car, as any visitor can.
 * `fn` also gets the user, to say what they may open next. Errors become an ActionResult as in `command()`.
 */
export async function integrationCommand<T>(
  integration: Actor,
  gate: { resource: string; action: Action },
  fn: (ctx: ServiceContext, user: Actor) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const { actor } = await getRequestContext();
    if (!can(actor.permissions, gate.resource, gate.action)) throw new ForbiddenError(gate.resource, gate.action);
    const data = await runCommand({ actor: integration, siteId: null }, (ctx) => fn(ctx, actor));
    return { ok: true, data };
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) throw err;
    return translateActionResult(toActionError(err), await getUiLocale());
  }
}
