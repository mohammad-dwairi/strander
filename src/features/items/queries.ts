import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { call } from "../../ipc/commands";
import type { Item } from "../../ipc/types/Item";
import type { ItemDeletion } from "../../ipc/types/ItemDeletion";
import type { ItemLink } from "../../ipc/types/ItemLink";
import type { ItemMove } from "../../ipc/types/ItemMove";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { NewItem } from "../../ipc/types/NewItem";
import { noteSaved } from "../lastSaved";
import { createWritings } from "./writings";

const listKey = ({ workspaceId, projectId }: ItemsOfPlace) => [
  "items",
  workspaceId,
  projectId,
];
const itemKey = ({ workspaceId, projectId, id }: ItemOfPlace) => [
  "item",
  workspaceId,
  projectId,
  id,
];

/**
 * Every item of a project, or of the workspace itself when the project is null, the oldest first and without what is
 * written in it. Nothing is read while there is no place.
 */
export function useItems(workspaceId: string, projectId?: string | null) {
  return useQuery({
    queryKey: listKey({ workspaceId, projectId: projectId ?? null }),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => call("list_items", { workspaceId, projectId }),
  });
}

/** One item, whole. */
export function useItem(place: ItemOfPlace) {
  return useQuery({
    queryKey: itemKey(place),
    queryFn: () => call("read_item", place),
  });
}

/** Writes an item that the core answered with into what is read already. A read under way can be older than it. */
async function write(cache: QueryClient, workspaceId: string, item: Item) {
  const place = { workspaceId, projectId: item.projectId, id: item.id };
  const queryKey = listKey(place);
  await cache.cancelQueries({ queryKey });
  await cache.cancelQueries({ queryKey: itemKey(place) });
  cache.setQueryData(itemKey(place), item);
  cache.setQueryData<ItemSummary[]>(queryKey, (items) => {
    const before = items?.find(({ id }) => id === item.id);
    const summary: ItemSummary = {
      id: item.id,
      // A move that is under way is newer than the answer to a save.
      folderId: before ? before.folderId : item.folderId,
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

/** Creates an item. The caller makes the id once and keeps it for another try, so that one intent makes one item. */
export function useCreateItem() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (item: NewItem) => call("create_item", item),
    onSuccess: (created, { workspaceId }) => {
      noteSaved(cache, workspaceId);
      return write(cache, workspaceId, created);
    },
  });
}

/** Reads again what a deletion touched, whether it was made or refused. */
function readAfterDeletion(
  cache: QueryClient,
  item: ItemOfPlace,
  isDeleted: boolean,
) {
  const queryKey = itemKey(item);
  if (isDeleted) cache.removeQueries({ queryKey });
  return Promise.all([
    cache.invalidateQueries({ queryKey: listKey(item) }),
    !isDeleted && cache.invalidateQueries({ queryKey }),
  ]);
}

/** Deletes an item for good. The others are read again, because its links went with it. */
export function useDeleteItem() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: ItemDeletion) => call("delete_item", deletion),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, error, item) => readAfterDeletion(cache, item, !error),
  });
}

/** Puts an item into a folder, or at the top level. It is there at once, and goes back when the core refuses. */
export function useMoveItem() {
  const cache = useQueryClient();
  return useMutation({
    mutationKey: ["move-item"],
    // One after another, so that the last one wins.
    scope: { id: "move" },
    mutationFn: (move: ItemMove) => call("move_item", move),
    onMutate: async (move) => {
      const queryKey = listKey(move);
      await cache.cancelQueries({ queryKey });
      cache.setQueryData<ItemSummary[]>(queryKey, (items) =>
        items?.map((item) =>
          item.id === move.id ? { ...item, folderId: move.folderId } : item,
        ),
      );
    },
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, move) =>
      // Until the last of them is made, a read would show the one before.
      cache.isMutating({ mutationKey: ["move-item"] }) === 1
        ? cache.invalidateQueries({ queryKey: listKey(move) })
        : undefined,
  });
}

/** Links two items, or takes their link away. */
export function useChangeLink() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ isLinked, ...link }: ItemLink & { isLinked: boolean }) =>
      call(isLinked ? "link_items" : "unlink_items", link),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, link) =>
      cache.invalidateQueries({ queryKey: listKey(link) }),
  });
}

/** What is being written in the window, which its views come and go without. */
export function useCreateWritings() {
  const cache = useQueryClient();
  const [writings] = useState(() =>
    createWritings({
      read: (place) => call("read_item", place),
      save: async (change) => {
        const item = await call("change_item", change);
        noteSaved(cache, change.workspaceId);
        await write(cache, change.workspaceId, item);
        return item;
      },
      discard: (scratch) =>
        void call("delete_item", scratch).then(
          () => {
            noteSaved(cache, scratch.workspaceId);
            return readAfterDeletion(cache, scratch, true);
          },
          () => readAfterDeletion(cache, scratch, false),
        ),
    }),
  );
  return writings;
}

/** Reads the items of a place again after something else than an item changed where they are. */
export const readItemsAgain = (cache: QueryClient, place: ItemsOfPlace) =>
  cache.invalidateQueries({ queryKey: listKey(place) });
