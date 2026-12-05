"use server";

import { query } from "@/lib/session";
import { getMiniatureDay, getMiniatureEffects, getMiniatureSince, type MiniatureDay, type MiniatureLive } from "@/modules/miniature";
import type { StepEffects } from "@/modules/training";

const VIEW = { resource: "dashboard", action: "view" } as const;

/** One business day of the active site, scheduled for replay. */
export async function miniatureDayAction(date: string): Promise<MiniatureDay | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return query((ctx) => getMiniatureDay(ctx, date), VIEW);
}

/** Live mode: the scenes written since the cursor (none and the current cars on the first call). */
export async function miniatureLiveAction(cursor: string | null): Promise<MiniatureLive> {
  return query((ctx) => getMiniatureSince(ctx, cursor), VIEW);
}

/** Behind the scenes of one scene: what its command wrote. */
export async function miniatureEffectsAction(txId: string): Promise<StepEffects | null> {
  return query((ctx) => getMiniatureEffects(ctx, txId), VIEW).catch(() => null);
}
