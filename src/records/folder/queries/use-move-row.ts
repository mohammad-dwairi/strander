import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Folder } from "../../../ipc/types/folder";
import type { ItemSummary } from "../../../ipc/types/item-summary";
import { itemsKey } from "../../item";
import { noteSaved } from "../../saving";
import { withMove } from "../tree";
import { listKey, type Move, readPlaces } from "./cache";

/** Moves an item or a folder. It is there at once, and goes back when the core refuses. */
export function useMoveRow() {
  const cache = useQueryClient();
  return useMutation({
    mutationKey: ["move"],
    // One after another, so that the last one wins.
    scope: { id: "move" },
    mutationFn: ({ place, what: { type, id }, to, beforeId }: Move) =>
      type === "item"
        ? call("move_item", { ...place, id, folderId: to, beforeId })
        : call("move_folder", { ...place, id, parentId: to, beforeId }),
    onMutate: async ({ place, what, ...spot }) => {
      const folderKey = listKey(place);
      const itemKey = itemsKey(place);
      await cache.cancelQueries({ queryKey: folderKey });
      await cache.cancelQueries({ queryKey: itemKey });
      const folders = cache.getQueryData<Folder[]>(folderKey);
      const items = cache.getQueryData<ItemSummary[]>(itemKey);
      if (!folders || !items) return;
      const moved = withMove(folders, items, what, spot);
      cache.setQueryData(folderKey, moved.folders);
      cache.setQueryData(itemKey, moved.items);
    },
    onSuccess: (_, { place }) => noteSaved(cache, place.workspaceId),
    onSettled: (_, __, { place }) =>
      // Until the last of them is made, a read would show the one before.
      cache.isMutating({ mutationKey: ["move"] }) === 1
        ? readPlaces(cache, place)
        : undefined,
  });
}
