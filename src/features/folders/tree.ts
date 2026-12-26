import type { Folder } from "../../ipc/types/Folder";
import type { ItemKind } from "../../ipc/types/ItemKind";
import type { ItemSummary } from "../../ipc/types/ItemSummary";

/** What a folder holds, or the top level: its folders first, and then its items, each by its name. */
export interface Level {
  readonly folders: readonly (Level & { readonly folder: Folder })[];
  readonly items: readonly ItemSummary[];
}

/** "scratch10" comes after "scratch9". */
const { compare } = new Intl.Collator("en", { numeric: true });

function grouped<T>(all: readonly T[], keyOf: (one: T) => string | null) {
  const groups = new Map<string | null, T[]>();
  for (const one of all) {
    const group = groups.get(keyOf(one));
    if (group) group.push(one);
    else groups.set(keyOf(one), [one]);
  }
  return groups;
}

/**
 * The folders and the items in them. With a `kind`, only the items of that kind, and only the folders that lead to one.
 */
export function treeOf(
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  kind?: ItemKind,
): Level {
  const known = new Set(folders.map(({ id }) => id));
  const inside = grouped(folders, ({ parentId }) => parentId);
  const held = grouped(
    items.filter((item) => !kind || item.kind === kind),
    // Its folder can be deleted already while the items are still read again.
    ({ folderId }) => (folderId && known.has(folderId) ? folderId : null),
  );
  const levelOf = (id: string | null): Level => ({
    folders: (inside.get(id) ?? [])
      .toSorted((a, b) => compare(a.name, b.name))
      .map((folder) => ({ folder, ...levelOf(folder.id) }))
      .filter((level) => !kind || level.folders.length + level.items.length),
    items: (held.get(id) ?? []).toSorted((a, b) => compare(a.title, b.title)),
  });
  return levelOf(null);
}

/** The folder `id` after each one that it is in, the outermost first. Nothing for the top level. */
export function pathTo(
  folders: readonly Folder[],
  id: string | null | undefined,
): readonly Folder[] {
  const path: Folder[] = [];
  let at = folders.find((folder) => folder.id === id);
  while (at && !path.includes(at)) {
    path.unshift(at);
    const { parentId } = at;
    at = folders.find((folder) => folder.id === parentId);
  }
  return path;
}

/** "Payments / API", or nothing for the top level. */
export const pathWords = (
  folders: readonly Folder[],
  id: string | null | undefined,
) =>
  pathTo(folders, id)
    .map(({ name }) => name)
    .join(" / ");

/** Something in the tree that can be moved: a folder or an item, where it is now, and what it is called. */
export interface Movable {
  readonly type: "folder" | "item";
  readonly id: string;
  readonly name: string;
  readonly from: string | null;
}

export const folderToMove = ({ id, name, parentId }: Folder): Movable => ({
  type: "folder",
  id,
  name,
  from: parentId,
});

export const itemToMove = ({ id, title, folderId }: ItemSummary): Movable => ({
  type: "item",
  id,
  name: title,
  from: folderId,
});

/** Whether it would be somewhere else in the folder `to`, or at the top level: a folder cannot go into itself. */
export const canMoveTo = (
  folders: readonly Folder[],
  { type, id, from }: Movable,
  to: string | null,
) =>
  to !== from &&
  !(type === "folder" && pathTo(folders, to).some((over) => over.id === id));
