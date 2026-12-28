import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ItemLink } from "../../../ipc/types/item-link";
import { noteSaved } from "../../saving";
import { itemsKey } from "./cache";

/** Links two items, or takes their link away. */
export function useChangeLink() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ isLinked, ...link }: ItemLink & { isLinked: boolean }) =>
      call(isLinked ? "link_items" : "unlink_items", link),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, link) =>
      cache.invalidateQueries({ queryKey: itemsKey(link) }),
  });
}
