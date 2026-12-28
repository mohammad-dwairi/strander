import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { call } from "../../../ipc/commands";
import { noteSaved } from "../../saving";
import { createWritings } from "../writing";
import { readAfterDeletion, write } from "./cache";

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
