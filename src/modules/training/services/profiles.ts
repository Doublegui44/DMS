import { z } from "zod";
import type { ServiceContext } from "@/lib/context";
import { ValidationError } from "@/lib/errors";
import { parseInput } from "@/lib/validation";
import { ROLE_KEYS } from "@/modules/admin";

export const profileInputSchema = z.object({
  name: z.string().trim().min(1, "Enter your first name").max(60),
  roleKey: z.enum(ROLE_KEYS, { errorMap: () => ({ message: "Choose the job you are joining" }) }),
  siteId: z.string().min(1, "Choose your site"),
});
export type ProfileInput = z.input<typeof profileInputSchema>;

/** A new hire starts their training: their name, the job they join and their site. */
export async function createProfile(ctx: ServiceContext, input: ProfileInput) {
  ctx.require("training.course", "create");
  const data = parseInput(profileInputSchema, input);
  if (!(await ctx.tx.site.findUnique({ where: { id: data.siteId } }))) throw new ValidationError("Unknown site", { siteId: ["Choose your site"] });
  const profile = await ctx.tx.trainingProfile.create({ data });
  await ctx.audit({ action: "training_profile.create", entityType: "TrainingProfile", entityId: profile.id, after: profile });
  return profile;
}
