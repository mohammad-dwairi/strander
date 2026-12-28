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
  Annotation,
  Compartment,
  EditorState,
  type Extension,
  Prec,
  type StateEffect,
  type Text,
  Transaction,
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

/** Who hears of it now, or nobody. */
type Hearing = () => BesideLines | undefined;

/** A state of the text, which costs nothing to keep and little to compare. */
export type CodeText = Text;

/** What a view does because the other one did it. */
const isEcho = Annotation.define<boolean>();

/**
 * An editor of a file with code. It lives longer than the view that shows it, so that the cursor, the place on the page and
 * what can be undone stay while another file is on screen.
 *
 * It takes the plain text of the clipboard alone, and draws the signs that nobody sees, such as those that turn the
 * direction of a text, so that code does what it seems to do.
 *
 * It can be drawn in two elements at once, for the two sides of the page. The second view has a cursor and a place of its
 * own, and the same text: what is typed in one is in the other at once, and both undo the same steps.
 */
export interface CodeEditor {
  /**
   * Draws the editor in an element of the page, until the function that it returns is called. `hearing` says who hears of
   * what is pressed beside the lines there.
   */
  readonly mount: (host: HTMLElement, hearing?: Hearing) => () => void;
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
  const writing = new Compartment();
  /** While the text comes from the file, nobody typed. */
  let isReplacing = false;
  let isDisposed = false;
  /** Where the page was, which an element outside the window forgets. */
  let kept: StateEffect<unknown> | undefined;
  /** Whether the person comes to go on in it, until it is on screen. */
  let isAwaited = false;
  let before: string | undefined;
  let blamed: Blamed | undefined;
  /** Who hears of what is pressed beside the lines of each view. */
  const heard = new Map<EditorView, Hearing>();
  const besideOf = (view: EditorView) => heard.get(view)?.();
  const blame = blaming((commit, view) => besideOf(view)?.onCommit(commit));
  const writable = (canWrite: boolean) => EditorState.readOnly.of(!canWrite);

  /** A view of the text. `steps` is what can be undone in it. */
  function createView(doc: string | Text, steps: Extension) {
    const look = shownCode(name);
    const view: EditorView = new EditorView({
      doc,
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
          besideOf(view)?.onChange(shownChange(view, change), {
            x: gutters?.getBoundingClientRect().right ?? left,
            // Under all of it, unless its end is out of sight.
            y: below <= bottom ? below : view.documentTop + line.bottom,
          });
        }),
        foldGutter(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        steps,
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
          besideOf(view)?.onMenu({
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
          blame(view) {
            const beside = besideOf(view);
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
          const isOwn = !update.transactions.some((tr) =>
            tr.annotation(isEcho),
          );
          if (docChanged && isOwn && !isReplacing) onChange();
          if (startState.field(compared) !== state.field(compared))
            besideOf(view)?.onMoved();
          if (view === used && (docChanged || selectionSet))
            onSelect?.(linesOf(state));
        }),
        EditorView.domEventHandlers({
          focus: () => {
            if (view === used) return;
            used = view;
            onSelect?.(linesOf(view.state));
          },
        }),
      ],
      dispatchTransactions(transactions, view) {
        view.update(transactions);
        const other = view === first ? second : first;
        if (!other) return;
        for (const tr of transactions)
          if (tr.docChanged && !tr.annotation(isEcho))
            other.dispatch({
              changes: tr.changes,
              annotations: [isEcho.of(true), ...ownStep(tr)],
            });
      },
    });
    void look.colour(view, () => isDisposed || (view !== first && !second));
    // An editor hears of nothing beside its text by itself.
    view.scrollDOM.addEventListener("contextmenu", (event) => {
      const { target, clientX: x, clientY: y } = event;
      const beside = besideOf(view);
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
    return view;
  }

  /** The view that is there as long as the editor. */
  const first = createView(text, history());
  /** The one on the other side of the page, while both show the file. */
  let second: EditorView | undefined;
  /** The one that the person was in last. */
  let used = first;
  const each = (tell: (view: EditorView) => void) => {
    tell(first);
    if (second) tell(second);
  };

  /** Draws the first view, which keeps its place on the page until it is drawn again. */
  function mountFirst(host: HTMLElement, hearing: Hearing) {
    heard.set(first, hearing);
    host.append(first.dom);
    if (kept) first.dispatch({ effects: kept });
    if (isAwaited) first.focus();
    // The editor scrolls when it is drawn, and it can be taken away and put back before that.
    const drawn = requestAnimationFrame(() => (isAwaited = false));
    return () => {
      cancelAnimationFrame(drawn);
      if (isDisposed) return;
      if (!isAwaited) kept = first.scrollSnapshot();
      first.dom.remove();
      heard.delete(first);
      used = second ?? first;
    };
  }

  /** Draws a second view, which starts where the first one is. The steps to undo are those of the first one. */
  function mountSecond(host: HTMLElement, hearing: Hearing) {
    const step = (command: typeof undo) => () => command(first);
    const view = createView(
      first.state.doc,
      Prec.highest([
        keymap.of([
          { key: "Mod-z", run: step(undo), preventDefault: true },
          { key: "Mod-Shift-z", run: step(redo), preventDefault: true },
          { key: "Mod-y", run: step(redo), preventDefault: true },
        ]),
        EditorView.domEventHandlers({
          beforeinput({ inputType }) {
            const command = { historyUndo: undo, historyRedo: redo }[inputType];
            command?.(first);
            return command !== undefined;
          },
        }),
      ]),
    );
    second = view;
    heard.set(view, hearing);
    host.append(view.dom);
    const { main } = first.state.selection;
    view.dispatch({
      selection: main,
      effects: [
        writing.reconfigure(writable(!first.state.readOnly)),
        compareWith(before),
        blame.show(blamed),
        EditorView.scrollIntoView(main.head, { y: "center" }),
      ],
    });
    return () => {
      if (isDisposed) return;
      second = undefined;
      heard.delete(view);
      used = first;
      // The person was in this one alone, so the file is opened there again.
      if (!first.dom.isConnected) {
        first.dispatch({ selection: view.state.selection });
        kept = view.scrollSnapshot();
      }
      view.destroy();
    };
  }

  return {
    mount: (host, hearing = () => undefined) =>
      first.dom.isConnected && host !== first.dom.parentElement && !second
        ? mountSecond(host, hearing)
        : mountFirst(host, hearing),
    text: () => first.state.doc,
    replace(text) {
      const change = difference(first.state.doc.toString(), text);
      if (!change) return;
      isReplacing = true;
      first.dispatch({ changes: change, userEvent: "input.replace" });
      isReplacing = false;
    },
    rewrite(text) {
      const change = difference(first.state.doc.toString(), text);
      if (change)
        first.dispatch({
          changes: change,
          annotations: isolateHistory.of("full"),
          userEvent: "revert",
        });
    },
    undo: () => void undo(first),
    redo: () => void redo(first),
    allowWriting: (canWrite) =>
      each((view) =>
        view.dispatch({ effects: writing.reconfigure(writable(canWrite)) }),
      ),
    compare(text) {
      before = text;
      each((view) => view.dispatch({ effects: compareWith(text) }));
    },
    blame(lines) {
      blamed = lines;
      each((view) => view.dispatch({ effects: blame.show(lines) }));
    },
    goTo(place) {
      const { doc } = first.state;
      const to = place && placeIn(doc, place);
      const effect = to && EditorView.scrollIntoView(to.from, { y: "center" });
      // Selected from its end, so that the cursor is at its start.
      if (to) used.dispatch({ selection: { anchor: to.to, head: to.from } });
      if (used === first && effect) kept = effect;
      if (used.dom.isConnected) {
        if (effect) used.dispatch({ effects: effect });
        used.focus();
      } else isAwaited = true;
    },
    line: () => used.state.doc.lineAt(used.state.selection.main.head).number,
    focus: () => used.focus(),
    dispose() {
      isDisposed = true;
      each((view) => view.destroy());
    },
  };
}

/** What makes a transaction a step of its own to undo, because only the first view keeps the steps. */
function ownStep(transaction: Transaction) {
  const how = transaction.annotation(isolateHistory);
  return how ? [isolateHistory.of(how)] : [];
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
