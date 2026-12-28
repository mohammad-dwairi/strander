import { useState } from "react";
import { Dialog } from "../../components/controls";
import type { Folder } from "../../ipc/types/folder";
import type { ItemsOfPlace } from "../../ipc/types/items-of-place";
import { useChangeFolder } from "../../records/folder";
import { errorWords } from "../../records/words";
import { NameField } from "./name-field";

export interface RenameFolderProps {
  readonly place: ItemsOfPlace;
  readonly folder: Folder;
  readonly onClose: () => void;
}

export function RenameFolder({ place, folder, onClose }: RenameFolderProps) {
  const [name, setName] = useState(folder.name);
  const change = useChangeFolder();
  return (
    <Dialog
      title="Rename folder"
      action="Rename"
      isPending={change.isPending}
      problem={change.error ? errorWords(change.error) : undefined}
      onSubmit={() =>
        change.mutate(
          {
            ...place,
            id: folder.id,
            revision: folder.revision,
            name: name.trim(),
          },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    >
      <NameField value={name} onChange={setName} />
    </Dialog>
  );
}
