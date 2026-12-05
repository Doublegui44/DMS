// Public API of the miniature module (D-092): the dealership as a diorama whose little figures act
// out what the DMS really did, read from the audit log and the events of the same transactions.
// Read-only: it declares no events and writes nothing.
export * from "./domain/scenes";
export * from "./domain/schedule";
export {
  getMiniatureCast,
  getMiniatureDays,
  getMiniatureDay,
  getMiniatureHome,
  getMiniatureSince,
  getMiniatureEffects,
  type MiniatureDay,
  type MiniatureHome,
  type MiniatureLive,
  type MiniatureSnapshot,
} from "./queries/feed";
