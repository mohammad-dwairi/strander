import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { Folder } from "../../ipc/types/Folder";
import type { Item } from "../../ipc/types/Item";
import type { ItemKind } from "../../ipc/types/ItemKind";
import { errorWords } from "../words";
import { emptyDetails } from "./draft";
import { kindWords } from "./kindWords";
import { useCreateItem } from "./queries";

export interface NewItemProps {
  readonly workspaceId: string;
  /** Nothing for the workspace itself. */
  readonly projectId: string | null;
  readonly kind: ItemKind;
  /** The folder it goes into, or nothing for the top level. */
  readonly folder?: Folder;
  readonly onCreated: (item: Item) => void;
  readonly onClose: () => void;
}

/** Asks for the name of a new item. What it says is written in its place. */
export function NewItem({
  workspaceId,
  projectId,
  kind,
  folder,
  onCreated,
  onClose,
}: NewItemProps) {
  const [id] = useState(() => newId());
  const [title, setTitle] = useState("");
  const create = useCreateItem();
  const { one } = kindWords[kind];
  return (
    <Dialog
      title={folder ? `New ${one} in “${folder.name}”` : `New ${one}`}
      action={`Create ${one}`}
      isPending={create.isPending}
      problem={create.error ? errorWords(create.error) : undefined}
      onSubmit={() =>
        create.mutate(
          {
            workspaceId,
            projectId,
            id,
            folderId: folder?.id ?? null,
            details: emptyDetails(title.trim(), kind),
          },
          { onSuccess: onCreated },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : `Give the ${one} a name.`)}
        maxLength={120}
        autoFocus
      />
    </Dialog>
  );
}
