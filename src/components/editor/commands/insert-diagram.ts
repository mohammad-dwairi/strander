import { type Command, TextSelection } from "prosemirror-state";
import { isTextLine, nodes, schema } from "../schema";

/** What a new diagram starts with, which says how one is written. */
const SAMPLE_DIAGRAM = `flowchart LR
  A[First step] --> B{Is it right?}
  B -->|Yes| C[Next step]
  B -->|No| A`;

/** Puts a diagram where the cursor is, with its first words selected to be written over. */
export const insertDiagram: Command = (state, dispatch) => {
  const { $from } = state.selection;
  if ($from.depth === 0) return false;
  const top = $from.node(1);
  const isEmpty = isTextLine(top.type) && top.content.size === 0;
  const start = isEmpty ? $from.before(1) : $from.after(1);
  const end = $from.after(1);
  const isLast = end === state.doc.content.size;
  const diagram = nodes.code_block.create(
    { language: "mermaid" },
    schema.text(SAMPLE_DIAGRAM),
  );
  const { tr } = state;
  tr.replaceWith(start, end, [
    diagram,
    ...(isLast ? [nodes.paragraph.create()] : []),
  ]);
  const words = "First step";
  const from = start + 1 + SAMPLE_DIAGRAM.indexOf(words);
  tr.setSelection(TextSelection.create(tr.doc, from, from + words.length));
  dispatch?.(tr.scrollIntoView());
  return true;
};
