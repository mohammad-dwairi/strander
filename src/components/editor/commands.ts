import {
  chainCommands,
  createParagraphNear,
  exitCode,
  liftEmptyBlock,
  newlineInCode,
  setBlockType,
  splitBlock,
  toggleMark,
  wrapIn,
} from "prosemirror-commands";
import {
  type Attrs,
  Fragment,
  type Node,
  type NodeType,
  type ResolvedPos,
} from "prosemirror-model";
import {
  liftListItem,
  sinkListItem,
  splitListItem,
  wrapInList,
} from "prosemirror-schema-list";
import {
  type Command,
  type EditorState,
  NodeSelection,
  Selection,
  TextSelection,
  type Transaction,
} from "prosemirror-state";
import {
  cut,
  isTextLine,
  move,
  stepOf,
  type Unit,
  unitOf,
  unitsOf,
} from "./blocks";
import {
  type Form,
  isLive,
  isOwn,
  type LivePart,
  shownAs,
} from "../markdown/live";
import { type Fold, type NoteKind } from "../markdown/boxes";
import { hasFacts } from "./looks";
import { cellBelow, clearSelectedCells, insertTable, nextCell } from "./table";
import {
  backspaceInStep,
  enterInStep,
  freeDepth,
  isOnEmptyLine,
  stepAt,
  toWalkthrough,
} from "./steps";
import { isBox, isList, marks, nodes, schema, taskAttrs } from "./schema";

/** What a block can be turned into, and what can be put in with "/". */
export type BlockKind =
  | "text"
  | "heading"
  | "small-heading"
  | "bullets"
  | "numbers"
  | "tasks"
  | "quote"
  | "code"
  | "note"
  | "tip"
  | "warning"
  | "folded-note"
  | "answer"
  | "walkthrough"
  | "table"
  | "comparison"
  | "chart"
  | "key-numbers"
  | "phases"
  | "diagram"
  | "line"
  | "screen-break";

/** Runs commands one after another as one change. One that does not apply is passed over. */
export const inTurn =
  (...commands: readonly Command[]): Command =>
  (state, dispatch) => {
    const { tr } = state;
    let now = state;
    for (const command of commands)
      command(now, (step) => {
        step.steps.forEach((each) => tr.step(each));
        now = now.apply(step);
      });
    tr.setSelection(Selection.fromJSON(tr.doc, now.selection.toJSON()));
    if (!tr.docChanged) return false;
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** The item that a place is in, with its depth. */
function itemAround($at: ResolvedPos) {
  for (let depth = $at.depth; depth > 0; depth -= 1)
    if ($at.node(depth).type === nodes.list_item)
      return { depth, item: $at.node(depth), at: $at.before(depth) };
  return undefined;
}

/** Takes a line out of every list. */
const outOfList: Command = (state, dispatch) => {
  let isLifted = false;
  const { tr } = state;
  let now = state;
  while (itemAround(now.selection.$from)) {
    const before: EditorState = now;
    liftListItem(nodes.list_item)(before, (step) => {
      step.steps.forEach((each) => tr.step(each));
      now = now.apply(step);
    });
    if (now === before) break;
    isLifted = true;
  }
  if (isLifted) dispatch?.(tr);
  return isLifted;
};

/** Takes a line out of every list and quote. */
const flatten: Command = (state, dispatch) => {
  let isChanged = false;
  const { tr } = state;
  let now = state;
  const step = (change: Transaction) => {
    change.steps.forEach((each) => tr.step(each));
    now = now.apply(change);
    isChanged = true;
  };
  while (now.selection.$from.depth > 1) {
    const { doc, selection } = now;
    const isLifted = itemAround(selection.$from)
      ? liftListItem(nodes.list_item)(now, step)
      : liftOut(now, step);
    if (!isLifted || now.doc.eq(doc)) break;
  }
  if (!isChanged) return false;
  tr.setSelection(Selection.fromJSON(tr.doc, now.selection.toJSON()));
  dispatch?.(tr);
  return true;
};

const liftOut: Command = (state, dispatch) => {
  const { $from, $to } = state.selection;
  const range = $from.blockRange($to, (node) => node.type === nodes.blockquote);
  if (!range) return false;
  dispatch?.(state.tr.lift(range, range.depth - 1));
  return true;
};

const setTask =
  (isDone: boolean | null): Command =>
  (state, dispatch) => {
    const { $from, $to } = state.selection;
    const { tr } = state;
    const range = $from.blockRange($to, isList);
    if (!range) return false;
    let at = range.start;
    for (let place = range.startIndex; place < range.endIndex; place += 1) {
      tr.setNodeMarkup(at, null, taskAttrs(isDone));
      at += range.parent.child(place).nodeSize;
    }
    dispatch?.(tr);
    return true;
  };

/** Makes the list around the selection one of another kind, or puts lines without a list into one. */
const inList =
  (kind: "bullet_list" | "ordered_list"): Command =>
  (state, dispatch) => {
    const { $from, $to } = state.selection;
    const range = $from.blockRange($to, isList);
    if (!range) return wrapInList(nodes[kind])(state, dispatch);
    if (range.parent.type === nodes[kind]) return false;
    const { isLoose } = range.parent.attrs;
    const at = $from.before(range.depth);
    dispatch?.(state.tr.setNodeMarkup(at, nodes[kind], { isLoose }));
    return true;
  };

const line = (type: "paragraph" | "heading", attrs?: Attrs) =>
  inTurn(flatten, setBlockType(nodes[type], attrs));

/** Puts a block without words in the place of an empty one, or after one with words, and goes on under it. */
const insert =
  (type: NodeType): Command =>
  (state, dispatch) => {
    const { $from } = state.selection;
    const { tr } = state;
    if ($from.depth === 0) return false;
    const top = $from.node(1);
    const isEmpty = isTextLine(top.type) && top.content.size === 0;
    const [from, to] = isEmpty
      ? [$from.before(1), $from.after(1)]
      : [$from.after(1), $from.after(1)];
    tr.replaceWith(from, to, [type.create(), nodes.paragraph.create()]);
    tr.setSelection(TextSelection.create(tr.doc, from + 2));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** What a new diagram starts with, which says how one is written. */
const SAMPLE_DIAGRAM = `flowchart LR
  A[First step] --> B{Is it right?}
  B -->|Yes| C[Next step]
  B -->|No| A`;

/** Puts a diagram where the cursor is, with its first words selected to be written over. */
const insertDiagram: Command = (state, dispatch) => {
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

/** Words for the first line of a note or an answer, which takes less than any other. */
function headOf(type: NodeType, words: Fragment) {
  const head = type === nodes.note ? nodes.note_title : nodes.question;
  const content = words.content.map((node) =>
    node.isText || head === nodes.question
      ? node.mark(head.allowedMarks(node.marks))
      : node.type.schema.text(" ", node.marks),
  );
  return head.create(null, content);
}

/**
 * Makes a note or an answer of the block at the top that the cursor is in. The words of a quote or of a note are what it
 * says, and a line is the question of an answer.
 */
const toBox =
  (type: NodeType, attrs?: NoteAttrs): Command =>
  (state, dispatch) => {
    const { $from } = state.selection;
    if ($from.depth === 0) return false;
    const top = $from.node(1);
    const at = $from.before(1);
    const isNote = type === nodes.note;
    let head = Fragment.empty;
    let body: readonly Node[];
    // Of one that is folded only the title is in sight, and an answer begins with its question.
    const isInBody = isNote && !attrs?.fold;
    let inside = at + 2;
    if (isTextLine(top.type)) {
      if (!isNote) head = top.content;
      body = [nodes.paragraph.create(null, isNote ? top.content : null)];
      if (isInBody) inside = $from.pos + 3;
      if (!isNote) inside = $from.pos + 1;
    } else if (top.type === nodes.blockquote) {
      body = top.children;
      if (isInBody) inside = $from.pos + 2;
    } else if (isBox(top)) {
      head = top.firstChild!.content;
      body = top.children.slice(1);
      inside = $from.pos;
    } else return false;
    const box = type.create(attrs, [headOf(type, head), ...body]);
    // It is that already.
    if (box.eq(top)) return true;
    const { tr } = state;
    tr.replaceWith(at, at + top.nodeSize, box);
    tr.setSelection(Selection.near(tr.doc.resolve(inside)));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

export interface NoteAttrs {
  readonly kind: NoteKind;
  readonly fold: Fold;
}

/** The same for a line that can be in a list. */
const box = (type: NodeType, attrs?: NoteAttrs): Command =>
  chainCommands(
    toBox(type, attrs),
    onLines(inTurn(outOfList, toBox(type, attrs))),
  );

export const note = (kind: NoteKind, fold: Fold = "") =>
  box(nodes.note, { kind, fold });

/** Gives the note at a place another kind, or lets it open and close. */
export const changeNote =
  (at: number, attrs: Partial<NoteAttrs>): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at);
    if (node?.type !== nodes.note) return false;
    dispatch?.(state.tr.setNodeMarkup(at, null, { ...node.attrs, ...attrs }));
    return true;
  };

/** Leaves the blocks of the note or the answer at a place, with its first line as a paragraph. */
export const unbox =
  (at: number): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at);
    if (!isBox(node)) return false;
    const [{ content }, ...body] = node!.children;
    const isEmpty = body.length === 1 && body[0].content.size === 0;
    const blocks = [
      ...(content.size > 0 ? [nodes.paragraph.create(null, content)] : []),
      ...(isEmpty && content.size > 0 ? [] : body),
    ];
    const { tr } = state;
    tr.replaceWith(at, at + node!.nodeSize, blocks);
    tr.setSelection(Selection.near(tr.doc.resolve(at + 1)));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** Adds a line to the facts of the answer at a place, and selects what it says. */
export const addFact =
  (at: number, name: string, says: string): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at);
    if (node?.type !== nodes.answer) return false;
    const line = nodes.paragraph.create(
      null,
      state.schema.text(`${name}: ${says}`),
    );
    const item = nodes.list_item.create(null, line);
    const end = at + node.nodeSize - 1;
    const isAfterFacts = hasFacts(node);
    const { tr } = state;
    tr.insert(
      isAfterFacts ? end - 1 : end,
      isAfterFacts ? item : nodes.bullet_list.create(null, item),
    );
    // Behind the end of the line, the item, the list and the answer.
    const to = at + tr.doc.nodeAt(at)!.nodeSize - 4;
    tr.setSelection(TextSelection.create(tr.doc, to - says.length, to));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** The note or the answer whose first line the cursor is in, with where it is. */
function boxOfHead({ $from }: Selection) {
  const { type } = $from.parent;
  if (type !== nodes.note_title && type !== nodes.question) return undefined;
  return { at: $from.before(1), node: $from.node(1) };
}

/** Return in the first line of a note or an answer goes on to what it says. */
const leaveHead: Command = (state, dispatch) => {
  const box = boxOfHead(state.selection);
  if (!box) return false;
  const start = box.at + 1 + box.node.firstChild!.nodeSize;
  const { tr } = state;
  if (!isTextLine(box.node.child(1).type))
    tr.insert(start, nodes.paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, start + 1));
  dispatch?.(tr.scrollIntoView());
  return true;
};

/** A block that is no line of words stays what it is. */
const onLines =
  (command: Command): Command =>
  (state, dispatch, view) =>
    isTextLine(state.selection.$from.parent.type) &&
    command(state, dispatch, view);

export const turnInto: Record<BlockKind, Command> = {
  text: chainCommands(
    onLines(line("paragraph")),
    setBlockType(nodes.paragraph),
  ),
  heading: onLines(line("heading", { level: 2 })),
  "small-heading": onLines(line("heading", { level: 3 })),
  bullets: onLines(
    inTurn(setBlockType(nodes.paragraph), inList("bullet_list"), setTask(null)),
  ),
  numbers: onLines(
    inTurn(
      setBlockType(nodes.paragraph),
      inList("ordered_list"),
      setTask(null),
    ),
  ),
  tasks: onLines(
    inTurn(
      setBlockType(nodes.paragraph),
      inList("bullet_list"),
      setTask(false),
    ),
  ),
  quote: onLines(
    inTurn(flatten, setBlockType(nodes.paragraph), wrapIn(nodes.blockquote)),
  ),
  code: onLines(inTurn(flatten, setBlockType(nodes.code_block))),
  note: note("note"),
  tip: note("tip"),
  warning: note("warning"),
  "folded-note": note("note", "-"),
  answer: box(nodes.answer),
  walkthrough: toWalkthrough,
  table: insertTable("table"),
  comparison: insertTable("comparison"),
  chart: insertTable("bars"),
  "key-numbers": insertTable("numbers"),
  phases: insertTable("phases"),
  diagram: insertDiagram,
  line: insert(nodes.rule),
  "screen-break": insert(nodes.screen_break),
};

/** Shows something of Strander where the cursor is, or below that block, and goes on writing under it. */
export const insertLive =
  ({ href, words }: LivePart): Command =>
  ({ selection, doc, tr }, dispatch) => {
    const { $from, to } = selection;
    const step = stepAt($from);
    // From its title it goes to the start of what the step says.
    const depth = step ? 3 : 1;
    const end = $from.depth > 0 ? $from.after(depth) : to;
    const start = isOnEmptyLine($from) ? $from.before(depth) : end;
    const live = nodes.live.create({ href, words });
    const next = doc.resolve(end).nodeAfter;
    const goesOn = !!next && isTextLine(next.type);
    tr.replaceWith(
      start,
      end,
      goesOn ? live : [live, nodes.paragraph.create()],
    );
    const below = tr.doc.resolve(start + live.nodeSize + 1);
    dispatch?.(tr.setSelection(Selection.near(below)).scrollIntoView());
    return true;
  };

export const isBlockKind = (id: string): id is BlockKind =>
  Object.hasOwn(turnInto, id);

export const toggle = (name: Exclude<keyof typeof marks, "link" | "literal">) =>
  toggleMark(marks[name]);

/** The link that the selection is in or starts in, with where it is. */
export function linkAt(state: EditorState) {
  const { $from, from, to, empty } = state.selection;
  const { parent } = $from;
  const start = $from.start();
  let found: { from: number; to: number; href: string } | undefined;
  parent.forEach((node, offset) => {
    const link = marks.link.isInSet(node.marks);
    const at = start + offset;
    const end = at + node.nodeSize;
    const isIn = empty ? at <= from && end >= from : at < to && end > from;
    if (!link || !isIn) return;
    const href = link.attrs.href as string;
    if (found?.href === href && found.to === at) found.to = end;
    else found ??= { from: at, to: end, href };
  });
  return found;
}

/** The same when nothing but the link is in its block, which stands in no other one. */
export function linkAlone(state: EditorState) {
  const { $from } = state.selection;
  const link = linkAt(state);
  const isAlone =
    link?.from === $from.start() &&
    link.to === $from.end() &&
    $from.depth === freeDepth($from) &&
    $from.parent.type === nodes.paragraph;
  return isAlone ? link : undefined;
}

/** Shows what the link at the cursor leads to: in its place when it stands alone, and else below its block. */
export const showAs =
  (form: Exclude<Form, "link">): Command =>
  (state, dispatch) => {
    const link = linkAt(state);
    if (!link || !isOwn(link.href)) return false;
    const words = state.doc.textBetween(link.from, link.to).trim();
    const part = { href: shownAs(link.href, form), words };
    if (!linkAlone(state)) return insertLive(part)(state, dispatch);
    const { $from } = state.selection;
    const live = nodes.live.create(part);
    const { tr } = state;
    tr.replaceWith($from.before(), $from.after(), live);
    tr.setSelection(NodeSelection.create(tr.doc, $from.before()));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** Makes the live part at a place a link again, with the cursor after it. */
const showAsLink =
  (at: number): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at);
    if (node?.type !== nodes.live) return false;
    const { href, words, title } = node.attrs as Record<string, string>;
    const mark = marks.link.create({ href: shownAs(href, "link"), title });
    const text = state.schema.text(words || "Link", [mark]);
    const { tr } = state;
    tr.replaceWith(at, at + node.nodeSize, nodes.paragraph.create(null, text));
    tr.setSelection(TextSelection.create(tr.doc, at + 1 + text.nodeSize));
    dispatch?.(tr.scrollIntoView());
    return true;
  };

/** Gives the live part at a place another address, which can say that it is a link from now on. */
export const changePart =
  (at: number, href: string): Command =>
  (state, dispatch) => {
    if (state.doc.nodeAt(at)?.type !== nodes.live) return false;
    if (!isLive(href)) return showAsLink(at)(state, dispatch);
    dispatch?.(state.tr.setNodeAttribute(at, "href", href));
    return true;
  };

/** Puts another link in the place of the live part, or its words alone when the person took the link away. */
export const replacePart =
  (at: number, { href, words }: LivePart): Command =>
  (state, dispatch) => {
    const node = state.doc.nodeAt(at);
    if (node?.type !== nodes.live) return false;
    const text = (words: string, href: string) =>
      state.schema.text(words, href ? [marks.link.create({ href })] : []);
    const next = isLive(href)
      ? nodes.live.create({ href, words })
      : nodes.paragraph.create(
          null,
          text(words || (node.attrs.words as string) || "Link", href),
        );
    dispatch?.(state.tr.replaceWith(at, at + node.nodeSize, next));
    return true;
  };

/** Puts a link where the cursor is: around the selected words, as a live part on an empty line, and else with its words. */
export const putLink =
  ({ href, words }: LivePart): Command =>
  (state, dispatch) => {
    if (linkAt(state) || !state.selection.empty)
      return setLink(href)(state, dispatch);
    if (!href) return false;
    const { $from } = state.selection;
    if (isOnEmptyLine($from) && isLive(href))
      return insertLive({ href, words })(state, dispatch);
    const text = state.schema.text(words, [marks.link.create({ href })]);
    dispatch?.(state.tr.replaceSelectionWith(text, false).scrollIntoView());
    return true;
  };

/** Gives the selected words an address, or takes it away when there is none. */
export const setLink =
  (href: string): Command =>
  (state, dispatch) => {
    const { from, to } = linkAt(state) ?? state.selection;
    if (from === to) return false;
    const { tr } = state;
    tr.removeMark(from, to, marks.link);
    if (href) tr.addMark(from, to, marks.link.create({ href }));
    dispatch?.(tr);
    return true;
  };

/** Marks a task as done, or as open again. */
export function toggleTask(state: EditorState, at: number): Transaction {
  const { isDone } = state.doc.nodeAt(at)!.attrs;
  return state.tr.setNodeMarkup(at, null, taskAttrs(!isDone));
}

export const toggleTaskAround: Command = (state, dispatch) => {
  const around = itemAround(state.selection.$from);
  if (!around || around.item.attrs.isDone === null) return false;
  dispatch?.(toggleTask(state, around.at));
  return true;
};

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

/** Selects the block that the cursor is in, for Escape. */
export const selectBlock: Command = (state, dispatch) => {
  if (state.selection instanceof NodeSelection) return false;
  const unit = unitOf(state);
  if (!unit) return false;
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, unit.at)));
  return true;
};

/** From a block that is selected to the one before or after it. */
export const walk =
  (by: -1 | 1): Command =>
  (state, dispatch) => {
    const { doc, selection, tr } = state;
    if (!(selection instanceof NodeSelection)) return false;
    const units = unitsOf(doc);
    const next = units[units.findIndex(({ at }) => at === selection.from) + by];
    if (!next) {
      if (by > 0) goBelow(state, dispatch);
      return true;
    }
    dispatch?.(
      tr.setSelection(NodeSelection.create(doc, next.at)).scrollIntoView(),
    );
    return true;
  };

/** Goes on writing at the end of the block that is selected. */
export const writeInBlock: Command = (state, dispatch) => {
  const { selection } = state;
  if (!(selection instanceof NodeSelection) || selection.node.isAtom)
    return false;
  const { node, from, to } = selection;
  // Of an item the words of its own, and not those of the items in it.
  const isItem = node.type === nodes.list_item;
  const last = isItem ? from + 1 + node.firstChild!.nodeSize : to;
  const end = Selection.near(state.doc.resolve(last - 1), -1);
  dispatch?.(state.tr.setSelection(end).scrollIntoView());
  return true;
};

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

/** What Backspace does at the start of a line that is more than text: it is text again. */
export const backspace: Command = (state, dispatch) => {
  if (clearSelectedCells(state, dispatch)) return true;
  if (backspaceInStep(state, dispatch)) return true;
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset > 0) return false;
  const { parent } = $from;
  const box = boxOfHead(state.selection);
  if (box) return unbox(box.at)(state, dispatch);
  // The one line that a note has cannot go into its title.
  const isAlone = isBox($from.node(1)) && $from.node(1).childCount === 2;
  if ($from.depth === 2 && isAlone) {
    const { doc, tr } = state;
    const head = Selection.near(doc.resolve($from.before() - 1), -1);
    dispatch?.(tr.setSelection(head).scrollIntoView());
    return true;
  }
  if (parent.type === nodes.heading || parent.type === nodes.code_block)
    return setBlockType(nodes.paragraph)(state, dispatch);
  const isFirst = $from.depth > 1 && $from.index($from.depth - 1) === 0;
  if (!isFirst) return false;
  const around = $from.node($from.depth - 1);
  if (around.type === nodes.list_item)
    return liftListItem(nodes.list_item)(state, dispatch);
  return around.type === nodes.blockquote && liftOut(state, dispatch);
};

/** Tab in a list never leaves the text, also when the item cannot go deeper. Elsewhere it goes on to the next field. */
export const indent: Command = (state, dispatch) => {
  if (nextCell(1)(state, dispatch)) return true;
  if (!itemAround(state.selection.$from)) return false;
  sinkListItem(nodes.list_item)(state, dispatch);
  return true;
};

export const outdent: Command = (state, dispatch) => {
  if (nextCell(-1)(state, dispatch)) return true;
  const around = itemAround(state.selection.$from);
  if (!around) return false;
  // One that is not in another item stays in its list.
  if (around.depth > 2) liftListItem(nodes.list_item)(state, dispatch);
  return true;
};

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

/** Goes on below the last block when that is one that the cursor cannot leave, such as a table. */
export const goBelow: Command = (state, dispatch) => {
  const { doc, selection } = state;
  const last = doc.lastChild!;
  const isInLast = selection.$to.index(0) >= doc.childCount - 1;
  if (!isInLast || isTextLine(last.type) || isList(last)) return false;
  const { tr } = state;
  tr.insert(doc.content.size, nodes.paragraph.create());
  tr.setSelection(Selection.atEnd(tr.doc));
  dispatch?.(tr.scrollIntoView());
  return true;
};
