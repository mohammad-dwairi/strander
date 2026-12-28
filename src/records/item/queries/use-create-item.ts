import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { NewItem } from "../../../ipc/types/new-item";
import { noteSaved } from "../../saving";
import { write } from "./cache";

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
