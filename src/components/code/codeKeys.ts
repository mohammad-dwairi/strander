import {
  addCursorAbove,
  addCursorBelow,
  copyLineDown,
  copyLineUp,
  cursorMatchingBracket,
  defaultKeymap,
  deleteLine,
  historyKeymap,
  indentSelection,
  insertBlankLine,
  moveLineDown,
  moveLineUp,
  selectLine,
  selectParentSyntax,
  toggleBlockComment,
  toggleComment,
  undoSelection,
} from "@codemirror/commands";
import {
  foldAll,
  foldCode,
  foldKeymap,
  unfoldAll,
  unfoldCode,
} from "@codemirror/language";
import { goToNextChunk, goToPreviousChunk } from "@codemirror/merge";
import {
  findNext,
  findPrevious,
  gotoLine,
  openSearchPanel,
  searchKeymap,
  selectNextOccurrence,
  selectSelectionMatches,
} from "@codemirror/search";
import { EditorSelection, Prec } from "@codemirror/state";
import {
  type Command,
  EditorView,
  type KeyBinding,
  keymap,
} from "@codemirror/view";
import type { ActionId } from "../keymap/actions";
import { actionIn } from "../keymap/keymap";

/** The words that are selected once more behind them, or the whole line where only the cursor is. */
const duplicate: Command = (view) => {
  const { state } = view;
  if (state.readOnly) return false;
  if (state.selection.ranges.every(({ empty }) => empty))
    return copyLineDown(view);
  const change = state.changeByRange((range) => {
    const text = state.doc.slice(range.from, range.to);
    return {
      changes: { from: range.to, insert: text },
      range: range.empty
        ? range
        : EditorSelection.range(range.to, range.to + text.length),
    };
  });
  view.dispatch(change, { scrollIntoView: true, userEvent: "input.copy" });
  return true;
};

const replace: Command = (view) => {
  openSearchPanel(view);
  view.dom.querySelector<HTMLInputElement>("[name=replace]")?.focus();
  return true;
};

/** What an editor of code does by keys that the person can change. */
const commands: { readonly [Id in ActionId]?: Command } = {
  find: openSearchPanel,
  replace,
  findNext,
  findPrevious,
  goToLine: gotoLine,
  matchingBracket: cursorMatchingBracket,
  extendSelection: selectParentSyntax,
  undoSelection,
  selectLine,
  selectNextOccurrence,
  selectOccurrences: selectSelectionMatches,
  cursorAbove: addCursorAbove,
  cursorBelow: addCursorBelow,
  duplicateLine: duplicate,
  deleteLine,
  moveLineUp,
  moveLineDown,
  newLine: insertBlankLine,
  commentLine: toggleComment,
  commentBlock: toggleBlockComment,
  indentLines: indentSelection,
  fold: foldCode,
  unfold: unfoldCode,
  foldAll,
  unfoldAll,
  nextChange: goToNextChunk,
  previousChange: goToPreviousChunk,
};

const known = new Set<Command | undefined>([
  ...Object.values(commands),
  copyLineDown,
  copyLineUp,
]);

/** What moves the cursor, selects and deletes as in every text, and what CodeMirror needs. The rest of its keys is above. */
export const plainKeys: readonly KeyBinding[] = [
  ...searchKeymap,
  ...historyKeymap,
  ...foldKeymap,
  ...defaultKeymap,
].filter(({ run }) => !known.has(run));

/** The keys of the person, before those of CodeMirror. `more` is what one kind of editor can do beside that. */
export function codeKeys(
  place: "code" | "diff",
  more: { readonly [Id in ActionId]?: Command } = {},
) {
  const run = (view: EditorView, event: KeyboardEvent) => {
    const id = actionIn(place, event);
    const command = id && (more[id] ?? commands[id]);
    return command?.(view) ?? false;
  };
  return [
    EditorView.editorAttributes.of({ "data-keys": place }),
    Prec.highest(
      EditorView.domEventHandlers({
        keydown: (event, view) => !event.isComposing && run(view, event),
      }),
    ),
    // The panel of the search is beside the text, and hears of its keys only here.
    keymap.of([{ any: run, scope: "search-panel" }]),
  ];
}
