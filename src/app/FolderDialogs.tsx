import { DeleteFolder } from "../features/folders/DeleteFolder";
import { NewFolder, RenameFolder } from "../features/folders/FolderForm";
import { MoveTo } from "../features/folders/MoveTo";
import type { Movable, Spot } from "../features/folders/tree";
import type { Folder } from "../ipc/types/Folder";
import type { ItemsOfPlace } from "../ipc/types/ItemsOfPlace";

/** What a person does with folders that needs a dialog. It names a folder by its id, because the folder can change. */
export type FolderTask =
  | { readonly do: "create"; readonly parentId?: string }
  | { readonly do: "rename"; readonly id: string }
  | { readonly do: "delete"; readonly id: string }
  | { readonly do: "move"; readonly what: Movable };

export interface FolderDialogsProps {
  readonly task: FolderTask;
  readonly place: ItemsOfPlace;
  readonly folders: readonly Folder[];
  readonly onCreated: (folder: Folder) => void;
  readonly onMove: (what: Movable, spot: Spot) => void;
  readonly onClose: () => void;
}

export function FolderDialogs({
  task,
  place,
  folders,
  onCreated,
  onMove,
  onClose,
}: FolderDialogsProps) {
  const find = (id?: string | null) => folders.find((one) => one.id === id);
  if (task.do === "create")
    return (
      <NewFolder
        place={place}
        parent={find(task.parentId)}
        onCreated={(folder) => {
          onCreated(folder);
          onClose();
        }}
        onClose={onClose}
      />
    );
  if (task.do === "move")
    return (
      <MoveTo
        what={task.what}
        folders={folders}
        onMove={(to) => onMove(task.what, { to, beforeId: null })}
        onClose={onClose}
      />
    );
  const folder = find(task.id);
  if (!folder) return null;
  return task.do === "rename" ? (
    <RenameFolder place={place} folder={folder} onClose={onClose} />
  ) : (
    <DeleteFolder
      place={place}
      folder={folder}
      parent={find(folder.parentId)}
      onClose={onClose}
    />
  );
}
