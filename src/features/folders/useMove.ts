import type { CommandError } from "../../ipc/types/CommandError";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import { useMoveItem } from "../items/queries";
import { useMoveFolder } from "./queries";
import type { Movable } from "./tree";

/** Moves an item or a folder of a place, and says why the last one stayed where it was. */
export function useMove({ workspaceId, projectId }: ItemsOfPlace) {
  const item = useMoveItem();
  const folder = useMoveFolder();
  const error: CommandError | null = item.error ?? folder.error;
  const reset = () => {
    item.reset();
    folder.reset();
  };
  return {
    error,
    reset,
    move({ type, id }: Movable, to: string | null) {
      reset();
      const place = { workspaceId, projectId, id };
      if (type === "item") item.mutate({ ...place, folderId: to });
      else folder.mutate({ ...place, parentId: to });
    },
  };
}
