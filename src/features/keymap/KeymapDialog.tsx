import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { Input, SearchField, useFilter } from "react-aria-components";
import { Button, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Dialog } from "../../components/Dialog";
import {
  type Action,
  type ActionId,
  actions,
  fixed,
  groups,
  type Place,
} from "../../components/keymap/actions";
import { type Chord, refusalOf } from "../../components/keymap/chords";
import {
  addChord,
  besideOf,
  inTheWayOf,
  isChanged,
  removeChord,
  resetAction,
  resetAll,
  useKeymap,
} from "../../components/keymap/keymap";
import { recordChords } from "../../components/keymap/useKeys";
import styles from "./KeymapDialog.module.css";

/** The search, while it waits for keys as an action does. */
const FIND = "find-by-keys";

/** What a person does with one action at the moment. */
interface Asking {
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

const where: Readonly<Record<Place, string>> = {
  everywhere: "everywhere else",
  text: "a text",
  code: "code",
  diff: "a diff",
  canvas: "a canvas",
  contents: "the contents",
  changes: "the changed files",
  tabs: "a tab",
  tickets: "a ticket",
  terminal: "the terminal",
};

const addId = (id: string) => `add-keys-${id}`;
const nameOf = ({ name, group }: Action) => `“${name}” (${group})`;

/** Says what a chord does elsewhere, because the innermost place decides. */
function noteOf(id: ActionId, chord: Chord) {
  const isEverywhere = actions
    .get(id)!
    .in.some((place) => place === "everywhere");
  const notes = besideOf(id, chord).map((other) =>
    isEverywhere
      ? `In ${where[other.in[0]]}, ${chord} still does “${other.name}”.`
      : `Everywhere else, ${chord} does “${other.name}”.`,
  );
  return notes.join(" ") || undefined;
}

/** All that can be done by keys, with the way to other keys for each. */
export function KeymapDialog({ onClose }: { readonly onClose: () => void }) {
  const keymap = useKeymap();
  const { contains } = useFilter({ sensitivity: "base" });
  const [sought, setSought] = useState("");
  const [asking, setAsking] = useState<Asking>();
  const [isResetting, setResetting] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const headings = useId();
  const recordedId = asking?.isRecording ? asking.id : undefined;

  const record = (id: Asking["id"]) => setAsking({ id, isRecording: true });
  /** The focus goes back to the button that the keys were asked for with. */
  const end = (id: Asking["id"], note?: string) => {
    setAsking(note ? { id, isRecording: false, note } : undefined);
    document.getElementById(addId(id))?.focus();
  };
  const give = (id: ActionId, chord: Chord) => {
    const note = noteOf(id, chord);
    addChord(id, chord);
    end(id, note);
  };
  const onChord = useEffectEvent((chord: Chord) => {
    if (!recordedId) return;
    if (chord === "⎋" || chord === "⇥") return end(recordedId);
    if (recordedId === FIND) {
      setSought(chord);
      return end(FIND);
    }
    const { isPlain, keys } = actions.get(recordedId)!;
    const refusal = keys.includes(chord)
      ? undefined
      : refusalOf(chord, isPlain ?? false);
    if (refusal)
      return setAsking({ id: recordedId, isRecording: true, refusal });
    const by = inTheWayOf(recordedId, chord);
    if (by.length > 0)
      return setAsking({
        id: recordedId,
        isRecording: false,
        taken: { chord, by },
      });
    give(recordedId, chord);
  });
  useEffect(() => {
    if (!recordedId) return;
    const stop = recordChords((chord) => onChord(chord));
    const leave = () => setAsking(undefined);
    // A press anywhere is something else that the person does. On its own button it starts anew.
    window.addEventListener("pointerdown", leave, { capture: true });
    window.addEventListener("blur", leave);
    return () => {
      stop();
      window.removeEventListener("pointerdown", leave, { capture: true });
      window.removeEventListener("blur", leave);
    };
  }, [recordedId]);

  const words = sought.trim();
  const fits = (group: string, name: string, keys: readonly string[]) =>
    keys.includes(words) || contains(name, words) || contains(group, words);
  const shown = groups.flatMap(({ name }) => {
    const rows = [...actions.values()].filter(
      ({ id, group, name: action }) =>
        group === name && fits(name, action, keymap.get(id)!),
    );
    return rows.length > 0 ? [{ name, rows }] : [];
  });
  const fixedRows = fixed.filter(({ name, keys }) =>
    fits("Always the same", name, [keys]),
  );
  const changed = [...actions.keys()].filter(isChanged).length;

  return (
    <Dialog title="Keyboard shortcuts" leave="Done" isWide onClose={onClose}>
      <p className={styles.about}>
        These are the keys of IntelliJ on a Mac, wherever it does the same.
        Yours take their place.
      </p>
      <div className={styles.top}>
        <SearchField
          aria-label="Find by name or keys"
          autoFocus
          value={sought}
          onChange={(text) => {
            setSought(text);
            list.current?.scrollTo?.(0, 0);
          }}
          className={styles.search}
        >
          <Input
            placeholder="Find by name or keys"
            // Return would leave the dialog, which has nothing to submit.
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            className={styles.find}
          />
        </SearchField>
        <IconButton
          id={addId(FIND)}
          icon="keyboard"
          label="Find by pressing keys"
          aria-pressed={recordedId === FIND}
          onPress={() => record(FIND)}
        />
        <span role="status" className={styles.asked}>
          {recordedId === FIND && "Press the keys…"}
        </span>
        {changed > 0 && (
          <Button
            kind={isResetting ? "danger" : "secondary"}
            onPress={() => {
              if (isResetting) resetAll();
              setAsking(undefined);
              setResetting(!isResetting);
            }}
            onBlur={() => setResetting(false)}
          >
            {isResetting
              ? `Reset ${changed} ${changed === 1 ? "action" : "actions"}`
              : "Reset all…"}
          </Button>
        )}
      </div>
      <div ref={list} className={styles.list}>
        {shown.map(({ name, rows }, index) => (
          <section key={name} aria-labelledby={`${headings}-${index}`}>
            <h3 id={`${headings}-${index}`} className={styles.heading}>
              {name}
            </h3>
            <ul className={styles.rows}>
              {rows.map((action) => (
                <Row
                  key={action.id}
                  action={action}
                  keys={keymap.get(action.id)!}
                  asking={asking?.id === action.id ? asking : undefined}
                  onAdd={() => record(action.id)}
                  onRemove={(chord) => {
                    removeChord(action.id, chord);
                    end(action.id);
                  }}
                  onReset={() => {
                    resetAction(action.id);
                    end(action.id);
                  }}
                  onTake={(chord) => give(action.id, chord)}
                  onCancel={() => end(action.id)}
                />
              ))}
            </ul>
          </section>
        ))}
        {fixedRows.length > 0 && (
          <section aria-labelledby={`${headings}-fixed`}>
            <h3 id={`${headings}-fixed`} className={styles.heading}>
              Always the same
            </h3>
            <ul className={styles.rows}>
              {fixedRows.map(({ name, keys }) => (
                <li key={name} className={styles.row}>
                  <span className={styles.name}>{name}</span>
                  <kbd className={styles.fixed}>{keys}</kbd>
                </li>
              ))}
            </ul>
          </section>
        )}
        {shown.length + fixedRows.length === 0 && (
          <p className={styles.nothing}>
            Nothing has this name, and nothing is done by these keys.
          </p>
        )}
      </div>
    </Dialog>
  );
}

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

function Row({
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
