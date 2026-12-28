import type { ItemSummary } from "../../../ipc/types/item-summary";

/** The items that changed last, the last one first, and `most` of them at most. */
export const latest = (items: readonly ItemSummary[], most?: number) =>
  items
    .toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, most);
