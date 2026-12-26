import { useState } from "react";
import { v7 as newId } from "uuid";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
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
  readonly onCreated: (item: Item) => void;
  readonly onClose: () => void;
}

/** Asks for the title of a new item. What it says is written in its place. */
export function NewItem({
  workspaceId,
  projectId,
  kind,
  onCreated,
  onClose,
}: NewItemProps) {
  const [id] = useState(() => newId());
  const [title, setTitle] = useState("");
  const create = useCreateItem();
  const { one } = kindWords[kind];
  return (
    <Dialog
      title={`New ${one}`}
      action={`Create ${one}`}
      isPending={create.isPending}
      problem={create.error ? errorWords(create.error) : undefined}
      onSubmit={() =>
        create.mutate(
          {
            workspaceId,
            projectId,
            id,
            details: emptyDetails(title.trim(), kind),
          },
          { onSuccess: onCreated },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Title"
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : `Give the ${one} a title.`)}
        maxLength={120}
        autoFocus
      />
    </Dialog>
  );
}
