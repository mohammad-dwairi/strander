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
import type { ItemOfProject } from "../../ipc/types/ItemOfProject";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { NewItem } from "../../ipc/types/NewItem";
import { noteSaved } from "../lastSaved";
import { createWritings } from "./writings";

const listKey = (projectId: string) => ["items", projectId];
const itemKey = (projectId: string, id: string) => ["item", projectId, id];

/** Every item of a project, the oldest first, without what is written in it. Nothing is read while no project is open. */
export function useItems(workspaceId?: string, projectId?: string) {
  return useQuery({
    queryKey: listKey(projectId ?? ""),
    queryFn:
      workspaceId && projectId
        ? () => call("list_items", { workspaceId, projectId })
        : skipToken,
  });
}

/** One item, whole. */
export function useItem(place: ItemOfProject) {
  return useQuery({
    queryKey: itemKey(place.projectId, place.id),
    queryFn: () => call("read_item", place),
  });
}

/** Writes an item that the core answered with into what is read already. A read under way can be older than it. */
async function write(cache: QueryClient, item: Item) {
  const queryKey = listKey(item.projectId);
  await cache.cancelQueries({ queryKey });
  await cache.cancelQueries({ queryKey: itemKey(item.projectId, item.id) });
  cache.setQueryData(itemKey(item.projectId, item.id), item);
  cache.setQueryData<ItemSummary[]>(queryKey, (items) => {
    const before = items?.find(({ id }) => id === item.id);
    const summary: ItemSummary = {
      id: item.id,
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
      return write(cache, created);
    },
  });
}

/** Deletes an item for good. The others are read again, because its links went with it. */
export function useDeleteItem() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: ItemDeletion) => call("delete_item", deletion),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, error, { projectId, id }) => {
      if (!error) cache.removeQueries({ queryKey: itemKey(projectId, id) });
      return Promise.all([
        cache.invalidateQueries({ queryKey: listKey(projectId) }),
        error && cache.invalidateQueries({ queryKey: itemKey(projectId, id) }),
      ]);
    },
  });
}

/** Links two items, or takes their link away. */
export function useChangeLink() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ isLinked, ...link }: ItemLink & { isLinked: boolean }) =>
      call(isLinked ? "link_items" : "unlink_items", link),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, { projectId }) =>
      cache.invalidateQueries({ queryKey: listKey(projectId) }),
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
        await write(cache, item);
        return item;
      },
    }),
  );
  return writings;
}
