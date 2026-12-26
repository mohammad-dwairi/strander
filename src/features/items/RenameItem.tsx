import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { CommandError } from "../../ipc/types/CommandError";
import type { ItemOfPlace } from "../../ipc/types/ItemOfPlace";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { errorWords } from "../words";
import { kindWords } from "./kindWords";
import type { Writings } from "./writings";

export interface RenameItemProps {
  readonly place: ItemOfPlace;
  readonly item: ItemSummary;
  readonly writings: Writings;
  readonly onClose: () => void;
}

/** Gives an item another name without going to it. It is a change like one that is typed at the top of its page. */
export function RenameItem({
  place,
  item,
  writings,
  onClose,
}: RenameItemProps) {
  const [title, setTitle] = useState(
    () => writings.all().get(item.id)?.draft.title || item.title,
  );
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<CommandError>();
  const { one } = kindWords[item.kind];
  return (
    <Dialog
      title={`Rename ${one}`}
      action="Rename"
      isPending={isPending}
      problem={error && errorWords(error)}
      onSubmit={() => {
        setPending(true);
        writings.rename(place, title.trim()).then(onClose, (error) => {
          setError(error as CommandError);
          setPending(false);
        });
      }}
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : `Give the ${one} a name.`)}
        maxLength={120}
        autoFocus
        isSelectedOnFocus
      />
    </Dialog>
  );
}
