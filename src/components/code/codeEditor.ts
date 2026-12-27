import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
} from "@codemirror/language";
import { searchKeymap } from "@codemirror/search";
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
import { changeMarks, compareWith } from "./changeMarks";
import { shownCode } from "./codeLook";
import { type CodePlace, placeIn } from "./codePlace";
import { difference } from "./difference";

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
  readonly allowWriting: (canWrite: boolean) => void;
  /** Marks the lines that are not as in another text, such as that of the last commit, or none without one. */
  readonly compare: (before?: string) => void;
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
  const writable = (canWrite: boolean) => EditorState.readOnly.of(!canWrite);

  const view = new EditorView({
    doc: text,
    extensions: [
      look.extensions,
      changeMarks,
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
      keymap.of([
        ...closeBracketsKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...defaultKeymap,
        indentWithTab,
      ]),
      EditorView.contentAttributes.of({
        "aria-label": name,
        spellcheck: "false",
        autocorrect: "off",
        autocapitalize: "off",
      }),
      writing.of(writable(canWrite)),
      EditorView.updateListener.of(({ docChanged, selectionSet, state }) => {
        if (docChanged && !isReplacing) onChange();
        if (docChanged || selectionSet) onSelect?.(linesOf(state));
      }),
    ],
  });
  void look.colour(view, () => isDisposed);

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
    allowWriting: (canWrite) =>
      view.dispatch({ effects: writing.reconfigure(writable(canWrite)) }),
    compare: (before) => view.dispatch({ effects: compareWith(before) }),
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
