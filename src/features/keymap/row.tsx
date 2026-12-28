import { Button, Buttons, IconButton } from "../../components/controls";
import {
  type Action,
  type ActionId,
  type Chord,
  isChanged,
} from "../../components/keymap";
import styles from "./keymap-dialog.module.css";

/** The search, while it waits for keys as an action does. */
export const FIND = "find-by-keys";

/** What a person does with one action at the moment. */
export interface Asking {
  readonly id: ActionId | typeof FIND;
  /** Whether the next keys are waited for. */
  readonly isRecording: boolean;
  /** Why the last ones could not be taken. */
  readonly refusal?: string;
  /** Keys that something else has, until the person says who gets them. */
  readonly taken?: { readonly chord: Chord; readonly by: readonly Action[] };
  /** What else the keys do that were just added. */
  readonly note?: string;
}

export const addId = (id: string) => `add-keys-${id}`;

const nameOf = ({ name, group }: Action) => `“${name}” (${group})`;

interface RowProps {
  readonly action: Action;
  readonly keys: readonly Chord[];
  readonly asking?: Asking;
  readonly onAdd: () => void;
  readonly onRemove: (chord: Chord) => void;
  readonly onReset: () => void;
  readonly onTake: (chord: Chord) => void;
  readonly onCancel: () => void;
}

export function Row({
  action,
  keys,
  asking,
  onAdd,
  onRemove,
  onReset,
  onTake,
  onCancel,
}: RowProps) {
  const { id, name } = action;
  const { isRecording = false, refusal, taken, note } = asking ?? {};
  return (
    <li className={styles.action} data-asked={asking && true}>
      <div className={styles.row}>
        <span className={styles.name}>{name}</span>
        {keys.map((chord) => (
          <span key={chord} className={styles.chord}>
            <kbd>{chord}</kbd>
            <IconButton
              icon="close"
              label={`Remove ${chord} from ${name}`}
              onPress={() => onRemove(chord)}
            />
          </span>
        ))}
        {isRecording && <span className={styles.asked}>Press the keys…</span>}
        <span className={styles.end}>
          {isChanged(id) && (
            <IconButton icon="undo" label={`Reset ${name}`} onPress={onReset} />
          )}
        </span>
        <IconButton
          id={addId(id)}
          icon="plus"
          label={`Add keys for ${name}`}
          aria-pressed={isRecording}
          onPress={onAdd}
        />
      </div>
      <div role="status">
        {(refusal ?? note) && (
          <p className={styles.note} data-refusal={refusal && true}>
            {refusal ?? note}
          </p>
        )}
        {taken && (
          <p className={styles.note}>
            {taken.chord} is used for {taken.by.map(nameOf).join(" and ")}.
          </p>
        )}
      </div>
      {taken && (
        <div className={styles.choice}>
          <Buttons>
            <Button onPress={onCancel}>Cancel</Button>
            <Button
              kind="primary"
              autoFocus
              onPress={() => onTake(taken.chord)}
            >
              Use it here instead
            </Button>
          </Buttons>
        </div>
      )}
    </li>
  );
}
