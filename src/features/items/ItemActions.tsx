import { useSyncExternalStore } from "react";
import { Icon } from "../../components/Icon";
import { MenuItem, MoreMenu } from "../../components/Menu";
import styles from "./ItemActions.module.css";
import { isUnsaved, type Writing, type Writings } from "./writings";

export interface ItemActionsProps {
  readonly id: string;
  readonly writings: Writings;
  /** Nothing for a scratch, which is in no folder. */
  readonly onMove?: () => void;
  readonly onDelete: () => void;
}

/** What can be done with the open item, and whether what is typed in it is saved. */
export function ItemActions({
  id,
  writings,
  onMove,
  onDelete,
}: ItemActionsProps) {
  const all = useSyncExternalStore(writings.subscribe, writings.all);
  const writing = all.get(id);
  return (
    <>
      <span role="status" className={styles.state}>
        {writing && stateWords(writing)}
      </span>
      <MoreMenu>
        {onMove && (
          <MenuItem
            icon={<Icon name="move" />}
            name="Move to…"
            onAction={onMove}
          />
        )}
        <MenuItem
          icon={<Icon name="trash" />}
          name="Delete"
          onAction={onDelete}
        />
      </MoreMenu>
    </>
  );
}

/** Of an item that is only read there is nothing to say. */
function stateWords(writing: Writing) {
  if (writing.error) return "Not saved";
  if (writing.isSaving || isUnsaved(writing)) return "Saving";
  return writing.isChanged ? "Saved" : "";
}

/** Names what could not be saved, also when it is not on screen. */
export function Unsaved({ writings }: { readonly writings: Writings }) {
  const all = useSyncExternalStore(writings.subscribe, writings.all);
  const failed = [...all.values()].filter(({ error }) => error);
  if (failed.length === 0) return null;
  return (
    <span className={styles.unsaved}>
      Not saved: {failed.map(({ saved }) => saved.title).join(", ")}
    </span>
  );
}
