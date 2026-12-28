import { Fragment, type Node, type ResolvedPos } from "prosemirror-model";
import {
  type Command,
  type EditorState,
  Selection,
  TextSelection,
} from "prosemirror-state";
import { isTextLine } from "./blocks";
import { nodes, schema } from "./schema";

/** The step that a place is in, with the walkthrough around it. Neither is ever in another block. */
export function stepAt($at: ResolvedPos) {
  if ($at.depth < 2 || $at.node(2).type !== nodes.step) return undefined;
  return {
    at: $at.before(2),
    node: $at.node(2),
    place: $at.index(1),
    walkthrough: { at: $at.before(1), node: $at.node(1) },
  };
}

/**
 * How deep the blocks are that stand by themselves around a place: at the top of the text, or in a step, which holds what
 * the text does.
 */
export const freeDepth = ($at: ResolvedPos) =>
  stepAt($at) && $at.depth > 2 ? 3 : 1;

/** Whether a place is in a line without words that stands by itself. */
export const isOnEmptyLine = ($at: ResolvedPos) =>
  $at.depth === freeDepth($at) &&
  $at.parent.type === nodes.paragraph &&
  $at.parent.content.size === 0;

/** Words for a title, which is bold as a whole and one line. */
const titleOf = (words: Fragment = Fragment.empty) =>
  nodes.step_title.create(
    null,
    words.content.map((node) =>
      node.isText
        ? node.mark(nodes.step_title.allowedMarks(node.marks))
        : schema.text(" "),
    ),
  );

const isTitle = ({ $from, empty }: Selection) =>
  empty && $from.parent.type === nodes.step_title;

/** An item as a step: its first line is the title. */
function stepOf({ children }: Node) {
  const [first, ...rest] = children;
  return first.type === nodes.paragraph
    ? nodes.step.create(null, [titleOf(first.content), ...rest])
    : nodes.step.create(null, [titleOf(), first, ...rest]);
}

/** Makes a walkthrough of the line that the cursor is in, or of the list, whose items become its steps. */
export const toWalkthrough: Command = (state, dispatch) => {
  const { $from } = state.selection;
  if ($from.depth === 0) return false;
  const top = $from.node(1);
  const at = $from.before(1);
  const isLine = isTextLine(top.type);
  const isPlainList =
    top.type === nodes.ordered_list || top.type === nodes.bullet_list;
  const hasTasks =
    isPlainList && top.children.some(({ attrs }) => attrs.isDone !== null);
  if (!isLine && (!isPlainList || hasTasks)) return false;
  const steps = isLine
    ? [nodes.step.create(null, titleOf(top.content))]
    : top.children.map(stepOf);
  const { tr } = state;
  tr.replaceWith(at, at + top.nodeSize, nodes.walkthrough.create(null, steps));
  const inside = isLine ? $from.pos + 2 : $from.pos;
  tr.setSelection(Selection.near(tr.doc.resolve(inside)));
  dispatch?.(tr.scrollIntoView());
  return true;
};

/** Makes a numbered list of the walkthrough around a place, with the titles as lines of it. */
export const toNumbers =
  (at: number): Command =>
  (state, dispatch) => {
    const found = stepAt(state.doc.resolve(at + 1));
    if (!found) return false;
    const { walkthrough } = found;
    const items = walkthrough.node.children.map(({ children }) => {
      const [title, ...body] = children;
      const isLine = title.content.size > 0 || body.length === 0;
      return nodes.list_item.create(null, [
        ...(isLine ? [nodes.paragraph.create(null, title.content)] : []),
        ...body,
      ]);
    });
    const isLoose = items.some(({ childCount }) => childCount > 1);
    const list = nodes.ordered_list.create({ isLoose }, items);
    const { tr } = state;
    const end = walkthrough.at + walkthrough.node.nodeSize;
    tr.replaceWith(walkthrough.at, end, list);
    tr.setSelection(Selection.near(tr.doc.resolve(walkthrough.at + 1)));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** Takes away a step that says nothing, with the cursor in a line after the walkthrough or in what is before it. */
function dropStep(state: EditorState, goesOn: boolean) {
  const { at, node, place, walkthrough } = stepAt(state.selection.$from)!;
  const { tr } = state;
  const isOnly = walkthrough.node.childCount === 1;
  if (isOnly || goesOn) {
    const start = isOnly ? walkthrough.at : at;
    const end = walkthrough.at + walkthrough.node.nodeSize;
    if (isOnly) tr.replaceWith(start, end, nodes.paragraph.create());
    else {
      tr.delete(start, at + node.nodeSize);
      tr.insert(tr.mapping.map(end), nodes.paragraph.create());
    }
    const line = isOnly ? start : tr.mapping.map(end, -1);
    return tr.setSelection(TextSelection.create(tr.doc, line + 1));
  }
  tr.delete(at, at + node.nodeSize);
  return tr.setSelection(
    Selection.near(tr.doc.resolve(at), place === 0 ? 1 : -1),
  );
}

/**
 * Return in a title goes on to what the step says, and out of the walkthrough from an empty one at its end. In an empty line
 * at the end of a step it starts the next one.
 */
export const enterInStep: Command = (state, dispatch) => {
  const { selection } = state;
  const { $from } = selection;
  const found = stepAt($from);
  if (!found) return false;
  const { at, node, place, walkthrough } = found;
  const { tr } = state;
  if (isTitle(selection)) {
    const isLast = place === walkthrough.node.childCount - 1;
    if (
      isLast &&
      node.childCount === 1 &&
      node.firstChild!.content.size === 0
    ) {
      dispatch?.(dropStep(state, true).scrollIntoView());
      return true;
    }
    const start = at + 1 + node.firstChild!.nodeSize;
    const next = node.maybeChild(1);
    if (!next || !isTextLine(next.type))
      tr.insert(start, nodes.paragraph.create());
    tr.setSelection(TextSelection.create(tr.doc, start + 1));
    dispatch?.(tr.scrollIntoView());
    return true;
  }
  const isAtEnd = $from.index(2) === node.childCount - 1;
  if (!selection.empty || !isOnEmptyLine($from) || !isAtEnd) return false;
  const line = $from.before(3);
  tr.delete(line, $from.after(3));
  tr.insert(line + 1, nodes.step.create(null, titleOf()));
  tr.setSelection(TextSelection.create(tr.doc, line + 3));
  dispatch?.(tr.scrollIntoView());
  return true;
};

/**
 * Backspace at the start of a title: a step without words goes away, the first one leaves the walkthrough, and what any other
 * says goes on in the step before it.
 */
export const backspaceInStep: Command = (state, dispatch) => {
  const { selection } = state;
  const { $from } = selection;
  if (!isTitle(selection) || $from.parentOffset > 0) return false;
  const { at, node, place, walkthrough } = stepAt($from)!;
  const [title, ...body] = node.children;
  if (title.content.size === 0 && body.length === 0) {
    dispatch?.(dropStep(state, false).scrollIntoView());
    return true;
  }
  const line = nodes.paragraph.create(null, title.content);
  const { tr } = state;
  const end = at + node.nodeSize;
  if (place > 0) {
    // Over the end of the step before it, into which it goes.
    tr.delete(at, end).insert(at - 1, [line, ...body]);
    tr.setSelection(TextSelection.create(tr.doc, at));
  } else {
    if (walkthrough.node.childCount === 1)
      tr.replaceWith(walkthrough.at, walkthrough.at + node.nodeSize + 2, [
        line,
        ...body,
      ]);
    else tr.delete(at, end).insert(walkthrough.at, [line, ...body]);
    tr.setSelection(TextSelection.create(tr.doc, walkthrough.at + 1));
  }
  dispatch?.(tr.scrollIntoView());
  return true;
};
