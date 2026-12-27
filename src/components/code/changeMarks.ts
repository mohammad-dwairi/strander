import { Chunk } from "@codemirror/merge";
import { StateEffect, StateField, Text } from "@codemirror/state";
import { EditorView, gutter, GutterMarker } from "@codemirror/view";

/** How exactly texts are compared: on a large one that differs a lot it gives up in time, and marks more than it has to. */
export const COMPARING = { scanLimit: 500, timeout: 100 };

/** What was done to a line: it is new, it was another one, or something stood above it. */
export type LineChange = "added" | "modified" | "removed";

interface Compared {
  readonly before: Text;
  readonly chunks: readonly Chunk[];
}

const comparing = StateEffect.define<Text | undefined>();

const compared = StateField.define<Compared | undefined>({
  create: () => undefined,
  update(value, transaction) {
    for (const effect of transaction.effects)
      if (effect.is(comparing)) {
        const before = effect.value;
        const { newDoc } = transaction;
        return (
          before && { before, chunks: Chunk.build(before, newDoc, COMPARING) }
        );
      }
    if (!value || !transaction.docChanged) return value;
    const { before, chunks } = value;
    const { newDoc, changes } = transaction;
    return {
      before,
      chunks: Chunk.updateB(chunks, before, newDoc, changes, COMPARING),
    };
  },
});

/** What was done to a stretch of lines. */
export const changeOf = ({ fromA, toA, fromB, toB }: Chunk): LineChange =>
  fromA === toA ? "added" : fromB === toB ? "removed" : "modified";

class Mark extends GutterMarker {
  constructor(readonly change: LineChange) {
    super();
  }
  override eq(other: Mark) {
    return other.change === this.change;
  }
  override toDOM() {
    const mark = document.createElement("span");
    mark.className = "cm-change";
    mark.dataset.change = this.change;
    return mark;
  }
}
const marks = {
  added: new Mark("added"),
  modified: new Mark("modified"),
  removed: new Mark("removed"),
};

/** The marks beside the lines that are not as in the text that the editor is compared with. */
export const changeMarks = [
  compared,
  gutter({
    class: "cm-changes",
    lineMarker(view, line) {
      const chunk = view.state
        .field(compared)
        ?.chunks.find(
          ({ fromB, toB }) =>
            line.from === fromB || (line.from > fromB && line.from < toB),
        );
      return chunk ? marks[changeOf(chunk)] : null;
    },
    lineMarkerChange: ({ startState, state }) =>
      startState.field(compared) !== state.field(compared),
  }),
  EditorView.theme({
    ".cm-changes": { width: "6px" },
    ".cm-changes .cm-gutterElement": { display: "flex" },
    ".cm-change": {
      width: "3px",
      marginLeft: "1px",
      background: "var(--change)",
    },
    // Nothing of it is left, so it stands between two lines.
    ".cm-change[data-change=removed]": {
      width: "6px",
      height: "3px",
      marginTop: "-1px",
    },
  }),
];

/** Compares the text of an editor with another one from now on, or with none. */
export const compareWith = (before?: string) =>
  comparing.of(before === undefined ? undefined : Text.of(before.split("\n")));
