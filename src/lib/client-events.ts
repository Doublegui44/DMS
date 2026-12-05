/** Window event fired after a successful action, so side panels (training, D-089) refresh at once. */
export const CHANGED_EVENT = "dms:changed";

export function notifyChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGED_EVENT));
}
