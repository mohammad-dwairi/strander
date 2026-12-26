import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { Folder } from "../../ipc/types/Folder";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import { errorWords } from "../words";
import { useChangeFolder, useCreateFolder } from "./queries";

interface NameFieldProps {
  readonly value: string;
  readonly onChange: (name: string) => void;
}

const NameField = (props: NameFieldProps) => (
  <TextField
    {...props}
    label="Name"
    validate={(name) => (name.trim() ? null : "Give the folder a name.")}
    maxLength={80}
    autoFocus
    isSelectedOnFocus
  />
);

export interface NewFolderProps {
  readonly place: ItemsOfPlace;
  /** The folder it goes into, or nothing for the top level. */
  readonly parent?: Folder;
  readonly onCreated: (folder: Folder) => void;
  readonly onClose: () => void;
}

export function NewFolder({
  place,
  parent,
  onCreated,
  onClose,
}: NewFolderProps) {
  const [id] = useState(() => newId());
  const [name, setName] = useState("");
  const create = useCreateFolder();
  return (
    <Dialog
      title={parent ? `New folder in “${parent.name}”` : "New folder"}
      action="Create folder"
      isPending={create.isPending}
      problem={create.error ? errorWords(create.error) : undefined}
      onSubmit={() =>
        create.mutate(
          { ...place, id, parentId: parent?.id ?? null, name: name.trim() },
          { onSuccess: onCreated },
        )
      }
      onClose={onClose}
    >
      <NameField value={name} onChange={setName} />
    </Dialog>
  );
}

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
