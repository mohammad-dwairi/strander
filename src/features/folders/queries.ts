import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Folder } from "../../ipc/types/Folder";
import type { FolderChange } from "../../ipc/types/FolderChange";
import type { FolderDeletion } from "../../ipc/types/FolderDeletion";
import type { FolderMove } from "../../ipc/types/FolderMove";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import type { NewFolder } from "../../ipc/types/NewFolder";
import { readItemsAgain } from "../items/queries";
import { noteSaved } from "../lastSaved";

const listKey = ({ workspaceId, projectId }: ItemsOfPlace) => [
  "folders",
  workspaceId,
  projectId,
];

/** Every folder of a project, or of the workspace itself when the project is null. Nothing is read without a place. */
export function useFolders(workspaceId: string, projectId?: string | null) {
  return useQuery({
    queryKey: listKey({ workspaceId, projectId: projectId ?? null }),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => call("list_folders", { workspaceId, projectId }),
  });
}

/** Writes a folder that the core answered with into what is read already. */
async function write(cache: QueryClient, place: ItemsOfPlace, folder: Folder) {
  const queryKey = listKey(place);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Folder[]>(queryKey, (folders) =>
    folders?.some(({ id }) => id === folder.id)
      ? folders.map((other) => (other.id === folder.id ? folder : other))
      : folders && [...folders, folder],
  );
  noteSaved(cache, place.workspaceId);
}

/** Creates a folder. The caller keeps the id for another try, so that one intent makes one folder. */
export function useCreateFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (folder: NewFolder) => call("create_folder", folder),
    onSuccess: (created, folder) => write(cache, folder, created),
  });
}

/** Renames a folder. After a refusal the folders are read again, so that another try is made on what is there now. */
export function useChangeFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: FolderChange) => call("change_folder", change),
    onSuccess: (changed, change) => write(cache, change, changed),
    onError: (_, change) =>
      cache.invalidateQueries({ queryKey: listKey(change) }),
  });
}

/** Puts a folder into another one, or at the top level. It is there at once, and goes back when the core refuses. */
export function useMoveFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationKey: ["move-folder"],
    // One after another, so that the last one wins.
    scope: { id: "move" },
    mutationFn: (move: FolderMove) => call("move_folder", move),
    onMutate: async (move) => {
      const queryKey = listKey(move);
      await cache.cancelQueries({ queryKey });
      cache.setQueryData<Folder[]>(queryKey, (folders) =>
        folders?.map((folder) =>
          folder.id === move.id
            ? { ...folder, parentId: move.parentId }
            : folder,
        ),
      );
    },
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, move) =>
      cache.isMutating({ mutationKey: ["move-folder"] }) === 1
        ? cache.invalidateQueries({ queryKey: listKey(move) })
        : undefined,
  });
}

/** Deletes a folder. What was in it is somewhere else then, so the items are read again too. */
export function useDeleteFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: FolderDeletion) => call("delete_folder", deletion),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    // Nobody waits for the reads: the question closes once the folder is deleted.
    onSettled: (_, __, deletion) => {
      void cache.invalidateQueries({ queryKey: listKey(deletion) });
      void readItemsAgain(cache, deletion);
    },
  });
}
