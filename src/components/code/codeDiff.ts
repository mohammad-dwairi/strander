import {
  getChunks,
  goToNextChunk,
  goToPreviousChunk,
  MergeView,
} from "@codemirror/merge";
import { ChangeSet, EditorState, type Range } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { changeOf, COMPARING } from "./changeMarks";
import type { Point } from "./codeEditor";
import { codeKeys, plainKeys } from "./codeKeys";
import { menuOfText, type TextActions, textActions } from "./codeMenu";
import { shownCode } from "./codeLook";
import { difference } from "./difference";
import { type Change, changesAt, exactly, rollbackOf } from "./rollback";
import {
  type DiffSide,
  LineNotes,
  type LineWriting,
  lineWriting,
  selectedLines,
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

/** Who puts changes back in the text of now, and takes that back. The diff itself changes nothing. */
export interface DiffRollback {
  /** `next` is the text of now without a change, and `now` the one that the person saw. */
  readonly onRollback: (next: string, now: string) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
}

/** What the menu of one side is about: what is selected there, or the line with the cursor. */
export interface DiffMenu {
  readonly at: Point;
  readonly text: TextActions;
  /** Puts the changes of these lines back. Nothing where there are none, or nobody can. */
  readonly rollBack?: () => void;
  /** Writes beside these lines. Nothing where nobody can. */
  readonly write?: () => void;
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
  /** Offers to put each change back from now on, or not any more. */
  readonly letRollBack: (rollback?: DiffRollback) => void;
  /** Says who shows the menu from now on. */
  readonly hearMenu: (onMenu?: (menu: DiffMenu) => void) => void;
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
  let rollback: DiffRollback | undefined;
  let focused: DiffSide = "after";
  let onMenu: ((menu: DiffMenu) => void) | undefined;
  const changesNow = () =>
    exactly(view.chunks, view.a.state.doc, view.b.state.doc);
  const rollBack = (wanted: readonly Change[]) => {
    if (!rollback || wanted.length === 0) return false;
    const [before, now] = [view.a.state.doc, view.b.state.doc];
    const changes = wanted.map((change) => rollbackOf(change, before, now));
    const next = ChangeSet.of(changes, now.length).apply(now);
    rollback.onRollback(next.toString(), now.toString());
    return true;
  };
  /** The button between the two sides, at the height of a change. */
  const rollbackButton = () => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "»";
    button.title = "Rollback";
    button.setAttribute("aria-label", "Rollback");
    button.addEventListener("mousedown", (event) => {
      // The view would write into the side itself, and past the file.
      event.stopPropagation();
      event.preventDefault();
    });
    button.addEventListener("click", () => {
      const change = changesNow()[Number(button.dataset.chunk)];
      if (change) rollBack([change]);
      // The button goes with the change, and ⌘Z is heard here.
      view.b.focus();
    });
    return button;
  };
  const take = (what: "onUndo" | "onRedo") => () => {
    rollback?.[what]();
    return rollback !== undefined;
  };
  const side = (which: DiffSide, doc: string, label: string) => {
    const code = shownCode(name);
    const changesHere = ({ state: { doc, selection } }: EditorView) =>
      changesAt(
        changesNow(),
        which === "before" ? "a" : "b",
        doc,
        selection.ranges,
      );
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
        rollbackLines: (view) => rollBack(changesHere(view)),
      }),
      menuOfText((view, at) => {
        const { from, to } = selectedLines(view.state);
        const isTaken = writing?.takes(which, from) && writing.takes(which, to);
        const canRollBack = rollback && changesHere(view).length > 0;
        onMenu?.({
          at,
          text: textActions(view),
          rollBack: canRollBack
            ? () => void rollBack(changesHere(view))
            : undefined,
          write: isTaken
            ? () => writeToSelection(view, which, () => writing)
            : undefined,
        });
      }),
      keymap.of([
        { key: "Mod-z", run: take("onUndo") },
        { key: "Mod-Shift-z", run: take("onRedo") },
        ...plainKeys,
      ]),
      EditorView.contentAttributes.of({ "aria-label": label }),
    ];
    return { doc, extensions, colour: code.colour };
  };
  const a = side("before", before, labels.before);
  const b = side("after", now, labels.now);
  const view: MergeView = new MergeView({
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
    letRollBack(now) {
      const isOther = !now !== !rollback;
      rollback = now;
      if (isOther)
        view.reconfigure({
          revertControls: now && "a-to-b",
          renderRevertControl: rollbackButton,
        });
    },
    hearMenu: (now) => void (onMenu = now),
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
