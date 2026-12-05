import type { RoleKey } from "@/modules/admin";
import type { Mission, Track, TrackKey } from "../curriculum";
import { INTRO } from "./intro";
import { SALESPERSON } from "./salesperson";
import { SALES_MANAGER } from "./sales-manager";
import { SERVICE_ADVISOR } from "./service-advisor";
import { TECHNICIAN } from "./technician";
import { SERVICE_MANAGER } from "./service-manager";
import { PARTS_ADVISOR } from "./parts-advisor";
import { PARTS_MANAGER } from "./parts-manager";
import { ACCOUNTANT } from "./accountant";
import { DEALER_PRINCIPAL } from "./dealer-principal";

/** Every track, in the order the training page lists them. */
export const TRACKS: Track[] = [INTRO, SALESPERSON, SALES_MANAGER, SERVICE_ADVISOR, TECHNICIAN, SERVICE_MANAGER, PARTS_ADVISOR, PARTS_MANAGER, ACCOUNTANT, DEALER_PRINCIPAL];

export const MISSIONS: Mission[] = TRACKS.flatMap((t) => t.missions);

export function findMission(key: string): Mission | undefined {
  return MISSIONS.find((m) => m.key === key);
}

export function findTrack(key: TrackKey): Track | undefined {
  return TRACKS.find((t) => t.key === key);
}

/** The intro, then the tracks made for this job (the others stay open to everyone). */
export function recommendedTracks(roleKey: RoleKey | string): TrackKey[] {
  return TRACKS.filter((t) => t.roles === "ALL" || (t.roles as string[]).includes(roleKey)).map((t) => t.key);
}

/** The mission to do next on a track: the first not finished whose prerequisite is. */
export function nextMission(track: Track, finished: Set<string>): Mission | null {
  return track.missions.find((m) => !finished.has(m.key) && (!m.inheritsFrom || finished.has(m.inheritsFrom))) ?? null;
}
