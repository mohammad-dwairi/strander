import { Dialog } from "../../components/Dialog";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { errorWords } from "../words";
import { kindWords } from "./kindWords";
import { useDeleteItem } from "./queries";

export interface DeleteItemProps {
  readonly workspaceId: string;
  /** Nothing for the workspace itself. */
  readonly projectId: string | null;
  readonly item: ItemSummary;
  readonly onDeleted: () => void;
  readonly onClose: () => void;
}

/** Asks before an item goes for good. */
export function DeleteItem({
  workspaceId,
  projectId,
  item: { id, kind, title, revision, linked },
  onDeleted,
  onClose,
}: DeleteItemProps) {
  const remove = useDeleteItem();
  const { one } = kindWords[kind];
  const reason =
    remove.error?.code === "item.changed"
      ? `This ${one} changed after you opened it. Delete it again if you still want to.`
      : remove.error && errorWords(remove.error);
  return (
    <Dialog
      title={`Delete “${title}”?`}
      action={`Delete ${one}`}
      kind="danger"
      isPending={remove.isPending}
      problem={reason ?? undefined}
      onSubmit={() =>
        remove.mutate(
          { workspaceId, projectId, id, revision },
          { onSuccess: onDeleted },
        )
      }
      onClose={onClose}
    >
      <p>
        The {one} is deleted.
        {linked.length > 0 && " What it is linked to stays."} This can’t be
        undone.
      </p>
    </Dialog>
  );
}
