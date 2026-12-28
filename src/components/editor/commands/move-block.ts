import type { Node } from "prosemirror-model";
import {
  type Command,
  type EditorState,
  NodeSelection,
  Selection,
  TextSelection,
  type Transaction,
} from "prosemirror-state";
import { cut, move, stepOf, type Unit, unitOf } from "../schema";

/** Selects a block that was moved or made, as it was: with the cursor in it, or as a whole. */
function selectIn(
  tr: Transaction,
  node: Node,
  was: { readonly selection: Selection; readonly at: number },
) {
  let at: number | undefined;
  tr.doc.descendants((other, place) => {
    if (other === node) at = place;
    return at === undefined;
  });
  if (at === undefined) return tr;
  const start = at;
  const { selection } = was;
  if (selection instanceof NodeSelection)
    return tr.setSelection(NodeSelection.create(tr.doc, start));
  const shift = start - was.at;
  const end = start + node.nodeSize;
  const within = (place: number) =>
    Math.min(Math.max(place + shift, start + 1), end - 1);
  return tr.setSelection(
    TextSelection.between(
      tr.doc.resolve(within(selection.anchor)),
      tr.doc.resolve(within(selection.head)),
    ),
  );
}

/** Moves the block that the cursor is in one step up or down. */
export const moveBlock =
  (by: -1 | 1): Command =>
  (state, dispatch) => {
    const unit = unitOf(state);
    const to = unit && stepOf(state.doc, unit, by);
    // At the end of the way the keys do nothing, and never what they do elsewhere.
    if (to === undefined) return unit !== undefined;
    dispatch?.(moveTo(state, unit!, to));
    return true;
  };

/** Moves a block to a place, and the cursor with it when it is in there. */
export function moveTo(state: EditorState, unit: Unit, to: number) {
  const { selection } = state;
  const tr = move(state.tr, unit, to);
  const { from } = selection;
  const isIn = from >= unit.at && from <= unit.at + unit.node.nodeSize;
  return (
    isIn ? selectIn(tr, unit.node, { selection, at: unit.at }) : tr
  ).scrollIntoView();
}

export function removeBlock(state: EditorState, unit: Unit): Transaction {
  const { tr } = state;
  const at = cut(tr, unit);
  tr.setSelection(Selection.near(tr.doc.resolve(at), -1));
  return tr.scrollIntoView();
}

export function duplicateBlock(state: EditorState, unit: Unit): Transaction {
  // A copy of its own, so that it can be told from the first one.
  const { type, attrs, content } = unit.node;
  const copy = type.create(attrs, content);
  const { tr, selection } = state;
  tr.insert(unit.at + unit.node.nodeSize, copy);
  return selectIn(tr, copy, { selection, at: unit.at }).scrollIntoView();
}

export const onBlock =
  (change: (state: EditorState, unit: Unit) => Transaction): Command =>
  (state, dispatch) => {
    const unit = unitOf(state);
    if (!unit) return false;
    dispatch?.(change(state, unit));
    return true;
  };
