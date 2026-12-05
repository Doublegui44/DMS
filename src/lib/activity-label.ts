/** An event type or audit action in the UI language; unknown ones are spelled out in English. */
export function activityLabel(t: { has: (key: string) => boolean; (key: string): string }, code: string): string {
  const key = code.replace(/\./g, "__");
  return t.has(key) ? t(key) : humanise(code);
}

/** "VehicleStatusChanged" → "Vehicle status changed"; "factory_order.ship" → "Factory order ship". */
function humanise(s: string): string {
  const spaced = s.replace(/[._]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
