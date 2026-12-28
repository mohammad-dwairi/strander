import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { noteSaved } from "../../saving";
import { type Copy, write } from "./cache";

/** Creates another item that says the same. Its links are its own, so it starts without any. */
export function useCopyItem() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({ from, typed, id, title, folderId }: Copy) => {
      const { content } = typed ?? (await call("read_item", from)).details;
      const { workspaceId, projectId } = from;
      const details = { title, content };
      return call("create_item", {
        workspaceId,
        projectId,
        id,
        folderId,
        details,
      });
    },
    onSuccess: (created, { from: { workspaceId } }) => {
      noteSaved(cache, workspaceId);
      return write(cache, workspaceId, created);
    },
  });
}
