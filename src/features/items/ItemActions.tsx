import { useSyncExternalStore } from "react";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { MenuItem, MoreMenu } from "../../components/Menu";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import styles from "./ItemActions.module.css";
import { useItem } from "./queries";
import { isUnsaved, type Writing, type Writings } from "./writings";

export interface ItemActionsProps {
  readonly place: ItemOfPlace;
  readonly isScratch: boolean;
  readonly writings: Writings;
  readonly onDelete: () => void;
}

/** What can be done with the open item, and whether what is typed in it is saved. */
export function ItemActions({
  place,
  isScratch,
  writings,
  onDelete,
}: ItemActionsProps) {
  const item = useItem(place).data;
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    place.id,
  );
  const more = (
    <MoreMenu>
      <MenuItem
        icon={<Icon name="trash" />}
        name="Delete"
        onAction={onDelete}
      />
    </MoreMenu>
  );
  // A scratch is always there to write in, so it has no "Edit" and no "Done".
  if (isScratch)
    return (
      <>
        {writing && (
          <span role="status" className={styles.state}>
            {stateWords(writing)}
          </span>
        )}
        {more}
      </>
    );
  if (writing)
    return (
      <>
        <span role="status" className={styles.state}>
          {stateWords(writing)}
        </span>
        <Button kind="primary" onPress={() => writings.end(place.id)}>
          Done
        </Button>
      </>
    );
  return (
    <>
      {more}
      <Button
        icon="pencil"
        isDisabled={!item}
        onPress={() => item && writings.start(place.workspaceId, item)}
      >
        Edit
      </Button>
    </>
  );
}

function stateWords(writing: Writing) {
  if (writing.error) return "Not saved";
  return writing.isSaving || isUnsaved(writing) ? "Saving" : "Saved";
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
