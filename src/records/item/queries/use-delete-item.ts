import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ItemDeletion } from "../../../ipc/types/item-deletion";
import { noteSaved } from "../../saving";
import { readAfterDeletion } from "./cache";

/** Deletes an item for good. The others are read again, because its links went with it. */
export function useDeleteItem() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: ItemDeletion) => call("delete_item", deletion),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, error, item) => readAfterDeletion(cache, item, !error),
  });
}
