import type { Folder } from "../../ipc/types/folder";
import type { ItemKind } from "../../ipc/types/item-kind";
import type { ItemSummary } from "../../ipc/types/item-summary";

/** A folder with what is in it, or an item. */
export type Row =
  | {
      readonly id: string;
      readonly place: number;
      readonly folder: Folder;
      readonly rows: readonly Row[];
    }
  | {
      readonly id: string;
      readonly place: number;
      readonly folder?: undefined;
      readonly item: ItemSummary;
    };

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
 * What is at the top level and in each folder, in the order that the person gave it. With a `kind`, only the items of that kind, and only the folders that lead to one.
 */
export function treeOf(
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  kind?: ItemKind,
): readonly Row[] {
  const known = new Set(folders.map(({ id }) => id));
  const inside = grouped(folders, ({ parentId }) => parentId);
  const held = grouped(
    items.filter((item) => !kind || item.kind === kind),
    // Its folder can be deleted already while the items are still read again.
    ({ folderId }) => (folderId && known.has(folderId) ? folderId : null),
  );
  const rowsOf = (id: string | null): readonly Row[] =>
    [
      ...(inside.get(id) ?? [])
        .map((folder) => ({
          id: folder.id,
          place: folder.place,
          folder,
          rows: rowsOf(folder.id),
        }))
        .filter(({ rows }) => !kind || rows.length > 0),
      ...(held.get(id) ?? []).map((item) => ({
        id: item.id,
        place: item.place,
        item,
      })),
    ].sort((one, other) => one.place - other.place);
  return rowsOf(null);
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
  /** A scratch is in no folder, and among other scratches alone. */
  readonly isScratch?: boolean;
}

/** Where something goes: into a folder or to the top level, and there right before something else or after everything. */
export interface Spot {
  readonly to: string | null;
  readonly beforeId: string | null;
}

export const folderToMove = ({ id, name, parentId }: Folder): Movable => ({
  type: "folder",
  id,
  name,
  from: parentId,
});

export const itemToMove = ({
  id,
  title,
  folderId,
  kind,
}: ItemSummary): Movable => ({
  type: "item",
  id,
  name: title,
  from: folderId,
  isScratch: kind === "scratch",
});

/** Whether it can be in the folder `to`, or at the top level: a folder cannot go into itself. */
const canBeIn = (
  folders: readonly Folder[],
  { type, id }: Movable,
  to: string | null,
) => !(type === "folder" && pathTo(folders, to).some((over) => over.id === id));

/** The ids of the items that move with it. */
export const itemsOf = (
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  { type, id }: Movable,
) =>
  type === "item"
    ? [id]
    : items
        .filter(({ folderId }) =>
          pathTo(folders, folderId).some((over) => over.id === id),
        )
        .map((item) => item.id);

/** Whether it can go into the folder `to`, or to the top level, and is not there yet. */
export const canMoveTo = (
  folders: readonly Folder[],
  what: Movable,
  to: string | null,
) => !what.isScratch && to !== what.from && canBeIn(folders, what, to);

/** What of a place is beside each other in `parent`, in its order. Scratches are among themselves. */
export function idsIn(
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  parent: string | null,
  isOfScratches = false,
): readonly string[] {
  const own = items.filter(
    ({ kind, folderId }) =>
      folderId === parent && (kind === "scratch") === isOfScratches,
  );
  const inner = isOfScratches
    ? []
    : folders.filter(({ parentId }) => parentId === parent);
  return [...inner, ...own]
    .sort((one, other) => one.place - other.place)
    .map(({ id }) => id);
}

/** Whether something would be in another spot there than it is now, and may be. */
export function canMoveToSpot(
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  what: Movable,
  { to, beforeId }: Spot,
) {
  if (beforeId === what.id || !canBeIn(folders, what, to)) return false;
  if (to !== what.from) return !what.isScratch;
  const beside = idsIn(folders, items, to, what.isScratch);
  return (beside[beside.indexOf(what.id) + 1] ?? null) !== beforeId;
}

/** The folders and items of a place once something is moved, as the core will have them. */
export function withMove(
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  { id }: Pick<Movable, "id">,
  { to, beforeId }: Spot,
) {
  const all = [
    ...folders.map(({ id, parentId, place }) => ({ id, in: parentId, place })),
    ...items.map(({ id, folderId, place }) => ({ id, in: folderId, place })),
  ];
  const before = all.find((one) => one.id === beforeId && one.in === to)?.place;
  const place = before ?? Math.max(0, ...all.map(({ place }) => place)) + 1;
  const placed = <T extends { readonly id: string; readonly place: number }>(
    one: T,
  ): T =>
    one.id === id
      ? { ...one, place }
      : before !== undefined && one.place >= before
        ? { ...one, place: one.place + 1 }
        : one;
  return {
    folders: folders.map((folder) => ({
      ...placed(folder),
      parentId: folder.id === id ? to : folder.parentId,
    })),
    items: items.map((item) => ({
      ...placed(item),
      folderId: item.id === id ? to : item.folderId,
    })),
  };
}
