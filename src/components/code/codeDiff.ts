import { defaultKeymap } from "@codemirror/commands";
import {
  getChunks,
  goToNextChunk,
  goToPreviousChunk,
  MergeView,
} from "@codemirror/merge";
import { searchKeymap } from "@codemirror/search";
import { EditorState, type Range } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { changeOf, COMPARING } from "./changeMarks";
import { shownCode } from "./codeLook";
import { difference } from "./difference";

export interface CodeDiffProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly before: string;
  readonly now: string;
  /** What each side is, for whoever hears it. */
  readonly labels: { readonly before: string; readonly now: string };
}

/** Two states of a text beside each other, with the same lines at the same height. Nothing can be written in either. */
export interface CodeDiff {
  readonly mount: (host: HTMLElement) => () => void;
  /** Shows other states. The place on the page stays. */
  readonly show: (before: string, now: string) => void;
  readonly toNext: () => void;
  readonly toPrevious: () => void;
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
}: CodeDiffProps): CodeDiff {
  let isDisposed = false;
  const side = (doc: string, label: string) => {
    const code = shownCode(name);
    const extensions = [
      code.extensions,
      changes,
      look,
      EditorState.readOnly.of(true),
      keymap.of([
        { key: "F7", run: goToNextChunk, shift: goToPreviousChunk },
        ...searchKeymap,
        ...defaultKeymap,
      ]),
      EditorView.contentAttributes.of({ "aria-label": label }),
    ];
    return { doc, extensions, colour: code.colour };
  };
  const a = side(before, labels.before);
  const b = side(now, labels.now);
  const view = new MergeView({
    a,
    b,
    gutter: false,
    diffConfig: COMPARING,
    collapseUnchanged: { margin: 4, minSize: 8 },
  });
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
    },
    toNext: () => void goToNextChunk(view.b),
    toPrevious: () => void goToPreviousChunk(view.b),
    dispose() {
      isDisposed = true;
      view.destroy();
    },
  };
}
