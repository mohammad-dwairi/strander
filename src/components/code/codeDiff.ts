import {
  getChunks,
  goToNextChunk,
  goToPreviousChunk,
  MergeView,
} from "@codemirror/merge";
import { EditorState, type Range } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { changeOf, COMPARING } from "./changeMarks";
import { codeKeys, plainKeys } from "./codeKeys";
import { shownCode } from "./codeLook";
import { difference } from "./difference";
import {
  type DiffSide,
  LineNotes,
  type LineWriting,
  lineWriting,
  writeToSelection,
} from "./lineNotes";

export interface CodeDiffProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly before: string;
  readonly now: string;
  /** What each side is, for whoever hears it. */
  readonly labels: { readonly before: string; readonly now: string };
  /** Whether something can stand under a line. */
  readonly hasNotes?: boolean;
}

/** Two states of a text beside each other, with the same lines at the same height. Nothing can be written in either. */
export interface CodeDiff {
  readonly mount: (host: HTMLElement) => () => void;
  /** Shows other states. The place on the page stays. */
  readonly show: (before: string, now: string) => void;
  readonly toNext: () => void;
  readonly toPrevious: () => void;
  /** Puts an element under a line, until the function that it gives is called. */
  readonly addNote: (
    side: DiffSide,
    line: number,
    element: HTMLElement,
  ) => () => void;
  /** Says who writes beside the lines from now on. */
  readonly letWrite: (writing?: LineWriting) => void;
  /** Writes beside the lines that are selected on the side that had the focus last. */
  readonly write: () => void;
  readonly dispose: () => void;
}

/** Says of each line in sight that is not on both sides what was done to it. */
const changes = EditorView.decorations.of(({ state, viewport }) => {
  const found: Range<Decoration>[] = [];
  const { chunks, side } = getChunks(state) ?? { chunks: [] };
  for (const chunk of chunks) {
    const [from, to] =
      side === "a" ? [chunk.fromA, chunk.toA] : [chunk.fromB, chunk.toB];
    const line = Decoration.line({
      attributes: { "data-change": changeOf(chunk) },
    });
    const end = Math.min(to, viewport.to + 1, state.doc.length + 1);
    let at = Math.max(from, viewport.from);
    while (at < end) {
      found.push(line.range(at));
      at = state.doc.lineAt(at).to + 1;
    }
  }
  return Decoration.set(found);
});

const look = EditorView.theme({
  ".cm-scroller": { cursor: "text" },
  "&.cm-merge-a .cm-changedLine, &.cm-merge-b .cm-changedLine": {
    backgroundColor: "var(--diff-modified)",
  },
  "&.cm-merge-b .cm-changedLine[data-change=added]": {
    backgroundColor: "var(--diff-added)",
  },
  "&.cm-merge-a .cm-changedLine[data-change=removed]": {
    backgroundColor: "var(--diff-removed)",
  },
  // The words that differ in a line that is on both sides.
  "&.cm-merge-a .cm-changedText, &.cm-merge-b .cm-changedText": {
    background: "none",
  },
  "&.cm-merge-a [data-change=modified] .cm-changedText, &.cm-merge-b [data-change=modified] .cm-changedText":
    {
      background:
        "linear-gradient(var(--git-modified), var(--git-modified)) bottom/100% 1px no-repeat",
    },
  ".cm-mergeSpacer": { backgroundColor: "var(--diff-blank)" },
  ".cm-collapsedLines": {
    padding: "4px 12px",
    color: "var(--text-muted)",
    background: "var(--bg-raised)",
    cursor: "default",
  },
  ".cm-collapsedLines:hover": { color: "var(--text-default)" },
});

export function createCodeDiff({
  name,
  before,
  now,
  labels,
  hasNotes = false,
}: CodeDiffProps): CodeDiff {
  let isDisposed = false;
  let writing: LineWriting | undefined;
  let focused: DiffSide = "after";
  const side = (which: DiffSide, doc: string, label: string) => {
    const code = shownCode(name);
    const extensions = [
      code.extensions,
      hasNotes
        ? [
            lineWriting(which, () => writing),
            EditorView.domEventHandlers({
              focus: () => void (focused = which),
            }),
          ]
        : [],
      changes,
      look,
      EditorState.readOnly.of(true),
      codeKeys("diff", {
        comment(view) {
          if (!hasNotes || !writing) return false;
          writeToSelection(view, which, () => writing);
          return true;
        },
      }),
      keymap.of(plainKeys),
      EditorView.contentAttributes.of({ "aria-label": label }),
    ];
    return { doc, extensions, colour: code.colour };
  };
  const a = side("before", before, labels.before);
  const b = side("after", now, labels.now);
  const view = new MergeView({
    a,
    b,
    gutter: false,
    diffConfig: COMPARING,
    collapseUnchanged: { margin: 4, minSize: 8 },
  });
  const notes = new LineNotes(view);
  void a.colour(view.a, () => isDisposed);
  void b.colour(view.b, () => isDisposed);

  const put = (editor: EditorView, text: string) => {
    const change = difference(editor.state.doc.toString(), text);
    if (change) editor.dispatch({ changes: change });
  };
  return {
    mount(host) {
      host.append(view.dom);
      return () => view.dom.remove();
    },
    show(before, now) {
      put(view.a, before);
      put(view.b, now);
      if (hasNotes) notes.draw();
    },
    toNext: () => void goToNextChunk(view.b),
    toPrevious: () => void goToPreviousChunk(view.b),
    addNote: (side, line, element) => {
      const remove = notes.add(side, line, element);
      return () => {
        if (!isDisposed) remove();
      };
    },
    letWrite: (now) => void (writing = now),
    write: () =>
      writeToSelection(
        focused === "after" ? view.b : view.a,
        focused,
        () => writing,
      ),
    dispose() {
      isDisposed = true;
      notes.dispose();
      view.destroy();
    },
  };
}
