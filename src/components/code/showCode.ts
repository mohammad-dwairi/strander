import { EditorState } from "@codemirror/state";
import { Decoration, EditorView, lineNumbers } from "@codemirror/view";
import type { ShownLine } from "./followLines";
import { shownCode } from "./codeLook";
import { type CodePlace, placeIn } from "./codePlace";

export interface ShownCodeProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly text: string;
  /** What is marked and in the middle, or nothing for a text that is shown from its start. */
  readonly place?: CodePlace;
  /** The lines in the place of a text, when they are a part of a file, with their own numbers and what was done to each. */
  readonly lines?: readonly ShownLine[];
}

const line = Decoration.line({ class: "cm-foundLine" });
const found = Decoration.mark({ class: "cm-found" });

const look = EditorView.theme({
  ".cm-scroller": { cursor: "text" },
  ".cm-foundLine": { backgroundColor: "var(--code-line)" },
  ".cm-found": { backgroundColor: "var(--code-found)" },
  ".cm-line[data-change=added]": { backgroundColor: "var(--diff-added)" },
  ".cm-line[data-change=removed]": { backgroundColor: "var(--diff-removed)" },
});

/** Gives lines out of a file the numbers that they have there, and the ground of what was done to them. */
const partOf = (lines: readonly ShownLine[]) => [
  lineNumbers({
    formatNumber: (at) =>
      // The gutter asks for a number of nines too, to be as wide as the widest.
      String(
        at > lines.length
          ? (lines.findLast(({ number }) => number)?.number ?? "")
          : (lines[at - 1].number ?? ""),
      ),
  }),
  EditorView.decorations.of(({ state }) =>
    Decoration.set(
      lines.flatMap(({ change }, at) =>
        change
          ? [
              Decoration.line({ attributes: { "data-change": change } }).range(
                state.doc.line(at + 1).from,
              ),
            ]
          : [],
      ),
    ),
  ),
];

/** Draws the lines around a place in a file, to read alone, until the function that it returns is called. */
export function showCode(
  host: HTMLElement,
  { name, text, place, lines }: ShownCodeProps,
) {
  let isDisposed = false;
  const code = shownCode(name);
  const state = EditorState.create({
    doc: lines ? lines.map(({ text }) => text).join("\n") : text,
    extensions: [
      code.extensions,
      look,
      lines ? partOf(lines) : [],
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      EditorView.contentAttributes.of({ "aria-label": name }),
      EditorView.decorations.of((view) => {
        if (!place) return Decoration.none;
        const { from, to } = placeIn(view.state.doc, place);
        const start = view.state.doc.lineAt(from).from;
        return Decoration.set([
          line.range(start),
          ...(to > from ? [found.range(from, to)] : []),
        ]);
      }),
    ],
  });
  const view = new EditorView({ state, parent: host });
  if (place)
    view.dispatch({
      effects: EditorView.scrollIntoView(placeIn(state.doc, place).from, {
        y: "center",
      }),
    });
  void code.colour(view, () => isDisposed);
  return () => {
    isDisposed = true;
    view.destroy();
  };
}
