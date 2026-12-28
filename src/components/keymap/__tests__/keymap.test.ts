import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type ActionId, actions } from "../actions";
import { chordOf, isChord, refusalOf } from "../chords";
import {
  actionOf,
  addChord,
  besideOf,
  inTheWayOf,
  isChanged,
  readKeymap,
  removeChord,
  resetAction,
  resetAll,
  shownKeys,
} from "../keymap";

const press = (init: KeyboardEventInit) =>
  chordOf(new KeyboardEvent("keydown", init));

beforeEach(resetAll);

afterEach(resetAll);

describe("a chord", () => {
  it.each<[string, KeyboardEventInit]>([
    ["⌘K", { key: "k", code: "KeyK", metaKey: true }],
    ["⇧⌘]", { key: "}", code: "BracketRight", metaKey: true, shiftKey: true }],
    ["⌥⌘P", { key: "π", code: "KeyP", metaKey: true, altKey: true }],
    ["⌥⌘`", { key: "Dead", code: "Backquote", metaKey: true, altKey: true }],
    ["⇧⌘+", { key: "+", code: "Equal", metaKey: true, shiftKey: true }],
    ["⌘−", { key: "-", code: "Minus", metaKey: true }],
    ["⇧1", { key: "!", code: "Digit1", shiftKey: true }],
    [
      "⌃⌥⇧⌘F12",
      {
        key: "F12",
        code: "F12",
        ctrlKey: true,
        altKey: true,
        shiftKey: true,
        metaKey: true,
      },
    ],
    ["⌘⌫", { key: "Backspace", code: "Backspace", metaKey: true }],
    // The letter that is typed where it stands elsewhere, and its place where no Latin letter is typed.
    ["⌘A", { key: "a", code: "KeyQ", metaKey: true }],
    ["⌘S", { key: "س", code: "KeyS", metaKey: true }],
    ["⌘[", { key: "ü", code: "BracketLeft", metaKey: true }],
  ])("should be %s", (chord, init) => {
    expect(press(init)).toBe(chord);
    expect(isChord(chord)).toBe(true);
  });

  it("should be nothing while only ⌘ is held", () => {
    expect(press({ key: "Meta", code: "MetaLeft", metaKey: true })).toBe(
      undefined,
    );
    expect(isChord("⌘")).toBe(false);
    expect(isChord("⌘⌥P")).toBe(false);
  });

  it("should be refused where it is needed for something else", () => {
    for (const chord of ["⌘Q", "⌘C", "K", "⇧K", "⌥L", "↩", "⇧↑", "⌥−", "⌘←"])
      expect(refusalOf(chord, false), chord).toBeTruthy();
    for (const chord of ["⌘K", "⌃K", "F5", "⇧F5", "⌥↑", "⇧⇧", "⇧⌘↩"])
      expect(refusalOf(chord, false), chord).toBe(undefined);
    expect(refusalOf("K", true)).toBe(undefined);
    expect(refusalOf("Space", true)).toBeTruthy();
  });
});

describe("the first keys", () => {
  it("should be chords, and never do two things at once", () => {
    for (const { id, keys } of actions.values())
      for (const chord of keys) {
        expect(isChord(chord), `${id} ${chord}`).toBe(true);
        expect(inTheWayOf(id, chord), `${id} ${chord}`).toEqual([]);
      }
  });

  /** From the reference of IntelliJ's own keymap for a Mac. */
  it.each<[ActionId, string]>([
    ["searchAll", "⇧⇧"],
    ["findFile", "⇧⌘O"],
    ["findInCode", "⇧⌘F"],
    ["back", "⌘["],
    ["nextTab", "⇧⌘]"],
    ["nextProject", "⌥⌘`"],
    ["showContents", "⌘1"],
    ["showCommit", "⌘0"],
    ["showGit", "⌘9"],
    ["showTerminal", "⌥F12"],
    ["commit", "⌘K"],
    ["pull", "⌘T"],
    ["rename", "⇧F6"],
    ["duplicateLine", "⌘D"],
    ["deleteLine", "⌘⌫"],
    ["moveLineUp", "⌥⇧↑"],
    ["extendSelection", "⌥↑"],
    ["selectNextOccurrence", "⌃G"],
    ["link", "⇧⌘U"],
  ])("should give %s %s, as IntelliJ does", (id, chord) =>
    expect(shownKeys(id)).toBe(chord),
  );

  it("should give a push none, because it cannot be taken back", () =>
    expect(shownKeys("push")).toBe(undefined));
});

describe("the keys of the person", () => {
  const kept = () => JSON.parse(localStorage.getItem("keymap") ?? "null");

  it("should take a chord from what had it in the same place, and give it back", () => {
    addChord("push", "⌘T");
    expect(actionOf("everywhere", "⌘T")).toBe("push");
    expect(shownKeys("pull")).toBe(undefined);
    // The terminal is another place.
    expect(actionOf("terminal", "⌘T")).toBe("newTerminal");
    expect(isChanged("pull")).toBe(true);

    resetAction("pull");
    expect(actionOf("everywhere", "⌘T")).toBe("pull");
    expect(shownKeys("push")).toBe(undefined);
    expect(kept()).toBe(null);
  });

  it("should give it back once it is removed there", () => {
    addChord("push", "⌘T");
    removeChord("push", "⌘T");
    expect(actionOf("everywhere", "⌘T")).toBe("pull");
  });

  it("should move a chord on between two actions that were changed", () => {
    addChord("push", "⌘J");
    addChord("pull", "⌘J");
    expect(actionOf("everywhere", "⌘J")).toBe("pull");
    expect(kept()).toEqual({ pull: ["⌘T", "⌘J"] });
  });

  it("should keep that an action has none", () => {
    removeChord("home", "⇧⌘H");
    readKeymap();
    expect(shownKeys("home")).toBe(undefined);
    expect(kept()).toEqual({ home: [] });
    resetAll();
    expect(shownKeys("home")).toBe("⇧⌘H");
  });

  it("should say what a chord does in another place", () => {
    const ids = (id: ActionId, chord: string) =>
      besideOf(id, chord).map((action) => action.id);
    expect(ids("push", "⌘B")).toEqual(["bold"]);
    expect(ids("bold", "⌘T")).toEqual(["pull"]);
    expect(ids("bold", "⌘D")).toEqual([]);
  });

  it("should leave out what was kept and is no action or no chord", () => {
    localStorage.setItem(
      "keymap",
      JSON.stringify({ home: ["⌘J", "x", 1], gone: ["⌘U"], pull: "⌘Y" }),
    );
    readKeymap();
    expect(shownKeys("home")).toBe("⌘J");
    expect(shownKeys("pull")).toBe("⌘T");
    for (const text of ["{", "[]", "null", "3"]) {
      localStorage.setItem("keymap", text);
      readKeymap();
      expect(shownKeys("home")).toBe("⇧⌘H");
    }
  });
});
