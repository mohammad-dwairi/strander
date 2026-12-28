import { Dialog } from "../../components/controls";
import type { Folder } from "../../ipc/types/folder";
import type { ItemsOfPlace } from "../../ipc/types/items-of-place";
import { useDeleteFolder } from "../../records/folder";
import { errorWords } from "../../records/words";

export interface DeleteFolderProps {
  readonly place: ItemsOfPlace;
  readonly folder: Folder;
  /** The folder it is in, or nothing at the top level. */
  readonly parent?: Folder;
  readonly onClose: () => void;
}

/** Asks before a folder goes. Nothing that is written goes with it. */
export function DeleteFolder({
  place,
  folder: { id, name, revision },
  parent,
  onClose,
}: DeleteFolderProps) {
  const remove = useDeleteFolder();
  return (
    <Dialog
      title={`Delete the folder “${name}”?`}
      action="Delete folder"
      kind="danger"
      isPending={remove.isPending}
      problem={remove.error ? errorWords(remove.error) : undefined}
      onSubmit={() =>
        remove.mutate({ ...place, id, revision }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <p>
        Only the folder is deleted. What is in it moves to{" "}
        {parent ? `“${parent.name}”` : "the top level"}. This can’t be undone.
      </p>
    </Dialog>
  );
}
