const PREFIX = "change:";

/** The id of the tab that shows what a change did to a text. No item has it, because theirs are UUIDs. */
export const changeTabId = (id: number) => PREFIX + id;

/** The change that the tab of that id shows, or nothing for a tab of anything else. */
export const changeTabAt = (id?: string) =>
  id?.startsWith(PREFIX) ? Number(id.slice(PREFIX.length)) : undefined;
