import type { ItemKind } from "../../ipc/types/item-kind";
import { kindWords } from "../../records/item";

/** What a person can create, and what there is a page with all of. */
export type Listed = ItemKind | "project";

const words: Record<Listed, { readonly one: string; readonly many: string }> = {
  ...kindWords,
  project: { one: "project", many: "Projects" },
};

export const listWords = (what: Listed) => words[what];

/** The id of the page with all of them, in the place of an item's. No item has it, because theirs are UUIDs. */
export const listId = (what: Listed) => `all-${what}`;

/** What the page of that id lists, or nothing for the id of an item. */
export const listedAt = (id?: string) =>
  (Object.keys(words) as Listed[]).find((what) => listId(what) === id);
