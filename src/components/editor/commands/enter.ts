import {
  chainCommands,
  createParagraphNear,
  exitCode,
  liftEmptyBlock,
  newlineInCode,
  setBlockType,
  splitBlock,
} from "prosemirror-commands";
import { liftListItem, splitListItem } from "prosemirror-schema-list";
import { type Command, TextSelection } from "prosemirror-state";
import { nodes, taskAttrs } from "../schema";
import { enterInStep } from "../steps";
import { cellBelow } from "../table";
import { leaveHead } from "./boxes";
import { inTurn } from "./in-turn";
import { insert } from "./insert";
import { flatten, itemAround } from "./lists";
import { writeInBlock } from "./select-block";

/** Ends code with an empty line at its end. */
const endCode: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const { parent } = $from;
  const isAtEnd = empty && $from.parentOffset === parent.content.size;
  if (parent.type !== nodes.code_block || !isAtEnd) return false;
  if (!parent.textContent.endsWith("\n")) return false;
  return inTurn(
    (now, step) => {
      step?.(now.tr.delete($from.pos - 1, $from.pos));
      return true;
    },
    (now, step) => exitCode(now, step),
  )(state, dispatch);
};

/** Makes code of "```", with its language after it, and a line across the page of "---". */
const readSigns: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const { parent } = $from;
  if (!empty || parent.type !== nodes.paragraph) return false;
  const text = parent.textContent;
  if ($from.parentOffset !== text.length) return false;
  const clear: Command = (now, step) => {
    step?.(now.tr.delete($from.start(), $from.end()));
    return true;
  };
  const code = /^```([\w+#.-]*)$/.exec(text);
  if (code)
    return inTurn(
      clear,
      flatten,
      setBlockType(nodes.code_block, { language: code[1] || null }),
    )(state, dispatch);
  // macOS makes one long dash of the first two.
  if ($from.depth !== 1 || !/^(---|—-)$/.test(text)) return false;
  return inTurn(clear, insert(nodes.rule))(state, dispatch);
};

/** Return within a paragraph of more lines: the one with the cursor is a block of its own after it. */
const splitLine: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const { parent } = $from;
  if (!empty || $from.depth !== 1 || parent.type !== nodes.paragraph)
    return false;
  let end: number | undefined;
  parent.forEach((node, offset) => {
    if (node.type === nodes.line_end && offset >= $from.parentOffset)
      end ??= $from.start() + offset;
  });
  if (end === undefined) return false;
  const { tr } = state;
  tr.delete(end, end + 1)
    .split(end)
    .split($from.pos);
  tr.setSelection(TextSelection.create(tr.doc, $from.pos + 2));
  dispatch?.(tr.scrollIntoView());
  return true;
};

/** What Return does: another item, task or paragraph, and out of a list or a quote from an empty line. */
export const enter = chainCommands(
  writeInBlock,
  cellBelow,
  leaveHead,
  enterInStep,
  readSigns,
  endCode,
  newlineInCode,
  (state, dispatch) => {
    const around = itemAround(state.selection.$from);
    if (!around) return false;
    // The next one is open, also after one that is done.
    const attrs = around.item.attrs.isDone === null ? {} : taskAttrs(false);
    return splitListItem(nodes.list_item, attrs)(state, dispatch);
  },
  liftListItem(nodes.list_item),
  splitLine,
  createParagraphNear,
  liftEmptyBlock,
  splitBlock,
);

export const breakLine: Command = chainCommands(
  cellBelow,
  newlineInCode,
  (state, dispatch) =>
    state.selection.$from.parent.type === nodes.note_title &&
    leaveHead(state, dispatch),
  (state, dispatch) =>
    state.selection.$from.parent.type === nodes.step_title &&
    enterInStep(state, dispatch),
  (state, dispatch) => {
    if (!state.selection.$from.parent.inlineContent) return false;
    dispatch?.(
      state.tr.replaceSelectionWith(nodes.line_end.create()).scrollIntoView(),
    );
    return true;
  },
);
