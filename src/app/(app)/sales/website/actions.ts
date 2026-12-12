"use server";

import { revalidatePath } from "next/cache";
import { integrationCommand } from "@/lib/session";
import { can } from "@/lib/rbac";
import type { ActionResult } from "@/lib/errors";
import { formDataToObject } from "@/lib/validation";
import { estimateMyCar, receiveWebEnquiry, WEBSITE_ACTOR, WEBSITE_GATE, type SellCarInput, type WebEnquiryInput } from "@/modules/sales";
import type { EnquiryConfirmation } from "@/components/website/form-parts";

export type EnquiryState = ActionResult<EnquiryConfirmation> | null;

/** `car.make`-style keys → `{ car: { make } }`. */
function nest(flat: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    const [head, ...rest] = key.split(".");
    if (!rest.length) out[head] = value;
    else out[head] = { ...((out[head] as Record<string, unknown>) ?? {}), [rest.join(".")]: value };
  }
  return out;
}

// The website acts as itself (WEBSITE_ACTOR, D-096) for any signed-in user who can see used cars.
async function send(input: WebEnquiryInput): Promise<EnquiryState> {
  const res = await integrationCommand(WEBSITE_ACTOR, WEBSITE_GATE, async (ctx, user) => {
    const r = await receiveWebEnquiry(ctx, input);
    return {
      number: r.enquiry.number,
      firstName: String(input.firstName ?? "").trim(),
      salesperson: r.salesperson ? `${r.salesperson.firstName} ${r.salesperson.lastName}` : null,
      leadId: r.lead.id,
      leadNumber: r.lead.number,
      canOpenLead: can(user.permissions, "sales.lead", "view", r.lead.siteId),
    };
  });
  if (res.ok) {
    revalidatePath("/sales", "layout");
    revalidatePath("/dashboard");
  }
  return res;
}

export async function sendEnquiryAction(vehicleId: string, _prev: EnquiryState, fd: FormData): Promise<EnquiryState> {
  return send({ ...formDataToObject(fd), vehicleId } as WebEnquiryInput);
}

export async function sendSellMyCarAction(_prev: EnquiryState, fd: FormData): Promise<EnquiryState> {
  return send({ ...nest(formDataToObject(fd)), kind: "SELL_MY_CAR" } as WebEnquiryInput);
}

export async function estimateMyCarAction(input: SellCarInput) {
  return integrationCommand(WEBSITE_ACTOR, WEBSITE_GATE, (ctx) => estimateMyCar(ctx, input));
}
