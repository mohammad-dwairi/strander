import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  history,
  indentWithTab,
  isolateHistory,
  redo,
  undo,
} from "@codemirror/commands";
import {
  bracketMatching,
  foldGutter,
  indentOnInput,
  indentUnit,
} from "@codemirror/language";
import {
  Compartment,
  EditorState,
  type StateEffect,
  type Text,
} from "@codemirror/state";
import {
  crosshairCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  rectangularSelection,
} from "@codemirror/view";
import { type Blamed, blaming } from "./blame";
import { menuOfText, type TextActions, textActions } from "./codeMenu";
import {
  changeBeside,
  changeMarks,
  changeOf,
  compared,
  compareWith,
  type LineChange,
  rollBack,
  rollBackHere,
  stepChange,
} from "./changeMarks";
import { codeKeys, plainKeys } from "./codeKeys";
import { shownCode } from "./codeLook";
import { type CodePlace, placeIn } from "./codePlace";
import { difference } from "./difference";
import { type Change, changesAt } from "./rollback";

export interface CodeEditorProps {
  /** The name of the file, which tells the language. */
  readonly name: string;
  readonly text: string;
  readonly canWrite: boolean;
  /** Called when the person changed the text. */
  readonly onChange: () => void;
  /** Called when other lines are selected, with the first and the last of them, or nothing for a cursor alone. */
  readonly onSelect?: (lines?: ChosenLines) => void;
}

/** The first and the last line that are selected, from 1. */
export type ChosenLines = readonly [first: number, last: number];

/** A place in the window. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Lines that are not as in the text that the editor is compared with. */
export interface ShownChange {
  readonly kind: LineChange;
  /** What stood there before. */
  readonly before: string;
  /** Puts it back, as one step that can be undone. Nothing in a file that cannot be written. */
  readonly rollBack?: () => void;
}

/** What the menu of an editor is about. */
export interface CodeMenu {
  readonly at: Point;
  /** The change that the line has, or those of what is selected. */
  readonly change?: ShownChange;
  /** What can be done with the text, or nothing for the menu beside the lines. */
  readonly text?: TextActions;
}

/** What happens when the person presses what stands beside the lines, or asks for a menu. */
export interface BesideLines {
  /** The mark of a change was pressed, and this is the place below it. */
  readonly onChange: (change: ShownChange, at: Point) => void;
  /** The right button was pressed there or in the text, or the keys for a menu. */
  readonly onMenu: (menu: CodeMenu) => void;
  /** What is marked is another one by now, so what is shown of a change is over. */
  readonly onMoved: () => void;
  /** The commit of a line was pressed. */
  readonly onCommit: (commit: string) => void;
  /** The person asked by keys who wrote the lines, or not to see it any more. */
  readonly onBlame: () => void;
}

/** A state of the text, which costs nothing to keep and little to compare. */
export type CodeText = Text;

/**
 * An editor of a file with code. It lives longer than the view that shows it, so that the cursor, the place on the page and
 * what can be undone stay while another file is on screen.
 *
 * It takes the plain text of the clipboard alone, and draws the signs that nobody sees, such as those that turn the
 * direction of a text, so that code does what it seems to do.
 */
export interface CodeEditor {
  /** Draws the editor in an element of the page, until the function that it returns is called. */
  readonly mount: (host: HTMLElement) => () => void;
  /** The text as it is now. */
  readonly text: () => CodeText;
  /** Puts another text in its place, as one step that can be undone. What is the same stays, and the cursor with it. */
  readonly replace: (text: string) => void;
  /** The same for what the person asked for elsewhere, such as beside the text before. */
  readonly rewrite: (text: string) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly allowWriting: (canWrite: boolean) => void;
  /** Marks the lines that are not as in another text, such as that of the last commit, or none without one. */
  readonly compare: (before?: string) => void;
  /** Shows who wrote the lines of that other text, or does not any more without them. */
  readonly blame: (blamed?: Blamed) => void;
  /** Says who hears of what is pressed beside the lines from now on. */
  readonly hear: (beside?: BesideLines) => void;
  /**
   * Selects a place, brings it to the middle of the page and puts the cursor there, at once or when it is drawn next.
   * Without a place, the person goes on where they were.
   */
  readonly goTo: (place?: CodePlace) => void;
  /** The number of the line with the cursor, from 1. */
  readonly line: () => number;
  readonly focus: () => void;
  readonly dispose: () => void;
}

export function createCodeEditor({
  name,
  text,
  canWrite,
  onChange,
  onSelect,
}: CodeEditorProps): CodeEditor {
  const look = shownCode(name);
  const writing = new Compartment();
  /** While the text comes from the file, nobody typed. */
  let isReplacing = false;
  let isDisposed = false;
  /** Where the page was, which an element outside the window forgets. */
  let kept: StateEffect<unknown> | undefined;
  /** Whether the person comes to go on in it, until it is on screen. */
  let isAwaited = false;
  let beside: BesideLines | undefined;
  const blame = blaming((commit) => beside?.onCommit(commit));
  const writable = (canWrite: boolean) => EditorState.readOnly.of(!canWrite);

  const view = new EditorView({
    doc: text,
    extensions: [
      look.extensions,
      blame.extension,
      changeMarks((view, line, change) => {
        const { left, bottom } = view.scrollDOM.getBoundingClientRect();
        const gutters = view.scrollDOM.querySelector(".cm-gutters");
        const end = view.lineBlockAt(
          Math.min(
            Math.max(change.fromB, change.toB - 1),
            view.state.doc.length,
          ),
        );
        const below = view.documentTop + end.bottom;
        // It gets the focus back once what opens is closed.
        view.focus();
        beside?.onChange(shownChange(view, change), {
          x: gutters?.getBoundingClientRect().right ?? left,
          // Under all of it, unless its end is out of sight.
          y: below <= bottom ? below : view.documentTop + line.bottom,
        });
      }),
      foldGutter(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      history(),
      rectangularSelection(),
      crosshairCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentUnit.of(indentOf(text)),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      menuOfText((view, at) => {
        const { doc, selection } = view.state;
        const { changes = [] } = view.state.field(compared) ?? {};
        const [change] = changesAt(changes, "b", doc, selection.ranges);
        const shown = change && shownChange(view, change);
        beside?.onMenu({
          at,
          change: shown && {
            ...shown,
            rollBack: shown.rollBack && (() => void rollBackHere(view)),
          },
          text: textActions(view),
        });
      }),
      codeKeys("code", {
        rollbackLines: rollBackHere,
        nextChange: stepChange(1),
        previousChange: stepChange(-1),
        blame() {
          beside?.onBlame();
          return beside !== undefined;
        },
      }),
      keymap.of([...closeBracketsKeymap, ...plainKeys, indentWithTab]),
      EditorView.contentAttributes.of({
        "aria-label": name,
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off",
      }),
      writing.of(writable(canWrite)),
      EditorView.updateListener.of((update) => {
        const { docChanged, selectionSet, startState, state } = update;
        if (docChanged && !isReplacing) onChange();
        if (startState.field(compared) !== state.field(compared))
          beside?.onMoved();
        if (docChanged || selectionSet) onSelect?.(linesOf(state));
      }),
    ],
  });
  void look.colour(view, () => isDisposed);
  // An editor hears of nothing beside its text by itself.
  view.scrollDOM.addEventListener("contextmenu", (event) => {
    const { target, clientX: x, clientY: y } = event;
    if (!beside || !(target as Element).closest(".cm-gutters")) return;
    event.preventDefault();
    const line = view.lineBlockAtHeight(y - view.documentTop);
    const change = changeBeside(view, line);
    view.focus();
    beside.onMenu({
      at: { x, y },
      change: change && shownChange(view, change),
    });
  });

  return {
    mount(host) {
      host.append(view.dom);
      if (kept) view.dispatch({ effects: kept });
      if (isAwaited) view.focus();
      // The editor scrolls when it is drawn, and it can be taken away and put back before that.
      const drawn = requestAnimationFrame(() => (isAwaited = false));
      return () => {
        cancelAnimationFrame(drawn);
        if (isDisposed) return;
        if (!isAwaited) kept = view.scrollSnapshot();
        view.dom.remove();
      };
    },
    text: () => view.state.doc,
    replace(text) {
      const change = difference(view.state.doc.toString(), text);
      if (!change) return;
      isReplacing = true;
      view.dispatch({ changes: change, userEvent: "input.replace" });
      isReplacing = false;
    },
    rewrite(text) {
      const change = difference(view.state.doc.toString(), text);
      if (change)
        view.dispatch({
          changes: change,
          annotations: isolateHistory.of("full"),
          userEvent: "revert",
        });
    },
    undo: () => void undo(view),
    redo: () => void redo(view),
    allowWriting: (canWrite) =>
      view.dispatch({ effects: writing.reconfigure(writable(canWrite)) }),
    compare: (before) => view.dispatch({ effects: compareWith(before) }),
    blame: (blamed) => view.dispatch({ effects: blame.show(blamed) }),
    hear: (now) => void (beside = now),
    goTo(place) {
      if (place) {
        const { from, to } = placeIn(view.state.doc, place);
        // Selected from its end, so that the cursor is at its start.
        view.dispatch({ selection: { anchor: to, head: from } });
        kept = EditorView.scrollIntoView(from, { y: "center" });
      }
      if (view.dom.isConnected) {
        if (place) view.dispatch({ effects: kept });
        view.focus();
      } else isAwaited = true;
    },
    line: () => view.state.doc.lineAt(view.state.selection.main.head).number,
    focus: () => view.focus(),
    dispose() {
      isDisposed = true;
      view.destroy();
    },
  };
}

/** What there is to say of a change, and what puts it back. */
function shownChange(view: EditorView, change: Change): ShownChange {
  const { before } = view.state.field(compared)!;
  return {
    kind: changeOf(change),
    before: before.sliceString(
      change.fromA,
      Math.max(change.fromA, change.toA - 1),
    ),
    rollBack: view.state.readOnly
      ? undefined
      : () => void rollBack(view, [change]),
  };
}

/** The lines that are selected. One that only the end of the selection touches is not. */
function linesOf({ selection, doc }: EditorState): ChosenLines | undefined {
  const { empty, from, to } = selection.main;
  if (empty) return undefined;
  const first = doc.lineAt(from);
  const last = doc.lineAt(to);
  const isTouched = last.from === to && last.number > first.number;
  return [first.number, last.number - (isTouched ? 1 : 0)];
}

/** What a step of the text is indented by, as most of its lines have it. */
export function indentOf(text: string) {
  const steps = new Map<string, number>();
  let before = 0;
  for (const [, blank] of text.slice(0, 50_000).matchAll(/^([\t ]*)\S/gm)) {
    if (blank.startsWith("\t")) {
      steps.set("\t", (steps.get("\t") ?? 0) + 1);
      continue;
    }
    const step = blank.length - before;
    before = blank.length;
    if (step < 2 || step > 8) continue;
    const unit = " ".repeat(step);
    steps.set(unit, (steps.get(unit) ?? 0) + 1);
  }
  const [most] = [...steps].sort(([, a], [, b]) => b - a);
  return most?.[0] ?? "    ";
}
