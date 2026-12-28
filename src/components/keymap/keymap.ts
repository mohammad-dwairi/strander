import { useSyncExternalStore } from "react";
import { type Action, type ActionId, actions, type Place } from "./actions";
import { type Chord, chordsOf, isChord } from "./chords";

/** The chords that the person gave to an action in the place of its own. Whatever is not in it has its own. */
type Changed = ReadonlyMap<ActionId, readonly Chord[]>;

const KEYMAP = "keymap";

/** Reads what was kept. What this Strander does not know is left out, and the rest stays. */
function read(): Changed {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEYMAP) ?? "{}");
    if (typeof kept !== "object" || kept === null) return new Map();
    return new Map(
      Object.entries(kept).flatMap(([id, keys]) =>
        actions.has(id as ActionId) && Array.isArray(keys)
          ? [[id as ActionId, keys.filter(isChord)] as const]
          : [],
      ),
    );
  } catch {
    return new Map();
  }
}

/** All chords by their actions, as they are now. */
type Keymap = ReadonlyMap<ActionId, readonly Chord[]>;

const doMeet = (one: Action, other: Action) =>
  one.in.some((place) => other.in.includes(place));

/** Of an action that nobody changed, the chords stay that the person gave to nothing else in the same place. */
function whole(changed: Changed): Keymap {
  return new Map(
    [...actions.values()].map((action) => [
      action.id,
      changed.get(action.id) ??
        action.keys.filter(
          (chord) =>
            ![...changed].some(
              ([id, keys]) =>
                keys.includes(chord) && doMeet(actions.get(id)!, action),
            ),
        ),
    ]),
  );
}

let changed = read();
let keymap = whole(changed);
const listeners = new Set<() => void>();

function change(next: Changed) {
  changed = next;
  keymap = whole(changed);
  for (const listener of listeners) listener();
  try {
    if (changed.size === 0) localStorage.removeItem(KEYMAP);
    else
      localStorage.setItem(KEYMAP, JSON.stringify(Object.fromEntries(changed)));
  } catch {
    // Storage that is refused or full changes only which keys the next launch has.
  }
}

/** Reads what is kept once more: another window changed it, or a test did. */
export function readKeymap() {
  changed = read();
  keymap = whole(changed);
  for (const listener of listeners) listener();
}

// It comes from other windows alone. Storage that was cleared as a whole names no key.
window.addEventListener("storage", ({ key }) => {
  if (key === KEYMAP || key === null) readKeymap();
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** All chords, for a view that shows many. */
export const useKeymap = () => useSyncExternalStore(subscribe, () => keymap);

/** The chord that a button or a menu shows for an action, or nothing when it has none. */
export const shownKeys = (id: ActionId): Chord | undefined =>
  keymap.get(id)?.[0];

/** The same, for a view that goes along with a change. */
export const useShownKeys = (id?: ActionId) =>
  useSyncExternalStore(subscribe, () => (id ? shownKeys(id) : undefined));

/** What the pressed keys do in a place, or nothing. */
export function actionIn(
  place: Place,
  event: Parameters<typeof chordsOf>[0],
): ActionId | undefined {
  for (const chord of chordsOf(event)) {
    const id = actionOf(place, chord);
    if (id) return id;
  }
}

/** What a chord does in a place, or nothing. */
export function actionOf(place: Place, chord: Chord): ActionId | undefined {
  for (const [id, keys] of keymap)
    if (keys.includes(chord) && actions.get(id)!.in.includes(place)) return id;
}

/** The actions that have a chord already and would do two things at once with it. */
export const inTheWayOf = (id: ActionId, chord: Chord): readonly Action[] =>
  [...actions.values()].filter(
    (other) =>
      other.id !== id &&
      keymap.get(other.id)!.includes(chord) &&
      doMeet(other, actions.get(id)!),
  );

/** The actions that have a chord where another one of them is never asked for: the innermost place decides. */
export const besideOf = (id: ActionId, chord: Chord): readonly Action[] => {
  const action = actions.get(id)!;
  const isEverywhere = action.in.includes("everywhere");
  return [...actions.values()].filter(
    (other) =>
      other.id !== id &&
      keymap.get(other.id)!.includes(chord) &&
      !doMeet(other, action) &&
      (isEverywhere || other.in.includes("everywhere")),
  );
};

/** Takes chords from all actions but one that the person gave them to, where they would do two things. */
function without(chords: readonly Chord[], id: ActionId) {
  const action = actions.get(id)!;
  return new Map(
    [...changed].map(([other, keys]) => [
      other,
      other !== id && doMeet(actions.get(other)!, action)
        ? keys.filter((chord) => !chords.includes(chord))
        : keys,
    ]),
  );
}

const areSame = (one: readonly Chord[], other: readonly Chord[]) =>
  one.length === other.length && one.every((chord, at) => chord === other[at]);

/** Forgets what is as it was at first, so that a later Strander can give it other keys. */
const kept = (next: ReadonlyMap<ActionId, readonly Chord[]>) =>
  new Map(
    [...next].filter(([id, keys]) => !areSame(keys, actions.get(id)!.keys)),
  );

/** Gives one more chord to an action, and takes it from what had it in the same place. */
export function addChord(id: ActionId, chord: Chord) {
  const keys = keymap.get(id)!;
  if (keys.includes(chord)) return;
  change(kept(without([chord], id).set(id, [...keys, chord])));
}

export function removeChord(id: ActionId, chord: Chord) {
  const keys = keymap.get(id)!.filter((other) => other !== chord);
  change(kept(new Map(changed).set(id, keys)));
}

/** Whether an action has other chords than at first. */
export const isChanged = (id: ActionId) =>
  !areSame(keymap.get(id)!, actions.get(id)!.keys);

/** Gives an action its first chords again, also those that something else has by now. */
export function resetAction(id: ActionId) {
  const next = without(actions.get(id)!.keys, id);
  next.delete(id);
  change(kept(next));
}

export const resetAll = () => change(new Map());
