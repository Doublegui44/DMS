/** The workshop's calendar (pure): open Monday to Saturday, closed on Sundays (D-088). */
import { addDays } from "@/lib/dates";

export const isWorkshopOpen = (date: Date) => date.getUTCDay() !== 0;

/** The date itself if the workshop is open that day, else the next day it is. */
export function nextWorkshopDay(date: Date): Date {
  let d = date;
  while (!isWorkshopOpen(d)) d = addDays(d, 1);
  return d;
}

/** The date itself if the workshop is open that day, else the last day it was. */
export function lastWorkshopDay(date: Date): Date {
  let d = date;
  while (!isWorkshopOpen(d)) d = addDays(d, -1);
  return d;
}

/** The six days the planner shows, Monday to Saturday: the week of the date, or the coming week on a Sunday. */
export function plannerWeek(date: Date): Date[] {
  const day = nextWorkshopDay(date);
  const monday = addDays(day, 1 - day.getUTCDay());
  return Array.from({ length: 6 }, (_, i) => addDays(monday, i));
}
