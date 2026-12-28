import type { QueryClient } from "@tanstack/react-query";
import type { Item } from "../../../ipc/types/item";
import type { ItemDetails } from "../../../ipc/types/item-details";
import type { ItemOfPlace } from "../../../ipc/types/item-of-place";
import type { ItemSummary } from "../../../ipc/types/item-summary";
import type { ItemsOfPlace } from "../../../ipc/types/items-of-place";

export const itemsKey = ({ workspaceId, projectId }: ItemsOfPlace) => [
  "items",
  workspaceId,
  projectId,
];

export const itemKey = ({ workspaceId, projectId, id }: ItemOfPlace) => [
  "item",
  workspaceId,
  projectId,
  id,
];

/** Writes an item that the core answered with into what is read already. A read under way can be older than it. */
export async function write(
  cache: QueryClient,
  workspaceId: string,
  item: Item,
) {
  const place = { workspaceId, projectId: item.projectId, id: item.id };
  const queryKey = itemsKey(place);
  await cache.cancelQueries({ queryKey });
  await cache.cancelQueries({ queryKey: itemKey(place) });
  cache.setQueryData(itemKey(place), item);
  cache.setQueryData<ItemSummary[]>(queryKey, (items) => {
    const before = items?.find(({ id }) => id === item.id);
    const summary: ItemSummary = {
      id: item.id,
      // A move that is under way is newer than the answer to a save.
      folderId: before ? before.folderId : item.folderId,
      place: before ? before.place : item.place,
      kind: item.details.content.kind,
      title: item.details.title,
      revision: item.revision,
      linked: before?.linked ?? [],
      updatedAt: item.updatedAt,
    };
    return before
      ? items!.map((other) => (other === before ? summary : other))
      : items && [...items, summary];
  });
}

/** Reads again what a deletion touched, whether it was made or refused. */
export function readAfterDeletion(
  cache: QueryClient,
  item: ItemOfPlace,
  isDeleted: boolean,
) {
  const queryKey = itemKey(item);
  if (isDeleted) cache.removeQueries({ queryKey });
  return Promise.all([
    cache.invalidateQueries({ queryKey: itemsKey(item) }),
    !isDeleted && cache.invalidateQueries({ queryKey }),
  ]);
}

/** What is copied: an item, and what is typed in it when that is newer than what the core has. */
export interface Copy {
  readonly from: ItemOfPlace;
  readonly typed?: ItemDetails;
  /** The id and the name of the copy. */
  readonly id: string;
  readonly title: string;
  readonly folderId: string | null;
}

/** Reads the items of a place again after something else than an item changed where they are. */
export const readItemsAgain = (cache: QueryClient, place: ItemsOfPlace) =>
  cache.invalidateQueries({ queryKey: itemsKey(place) });
