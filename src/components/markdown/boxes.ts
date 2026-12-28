import type {
  Blockquote,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from "mdast";
import type { IconName } from "../Icon";
import type { TableWords } from "./drawTable";
import { recordAt } from "./recordLinks";
import { answerIn, isDrawn, lookIn, type TableLook } from "./tableLooks";

/**
 * The parts of a text that stand out: a note, the answer to a question, and a walkthrough. Any other program shows a quote or
 * a numbered list, with a sign in its first line or a comment above it that says what it is, so a text loses nothing there.
 */
export type NoteKind = "note" | "tip" | "important" | "warning" | "caution";

/** The kinds that GitHub knows, with what each is called when a note has no title of its own. */
export const noteKinds: Readonly<
  Record<NoteKind, { readonly name: string; readonly icon: IconName }>
> = {
  note: { name: "Note", icon: "info" },
  tip: { name: "Tip", icon: "bulb" },
  important: { name: "Important", icon: "info" },
  warning: { name: "Warning", icon: "warning" },
  caution: { name: "Caution", icon: "warning" },
};

/** Whether a note opens and closes, and how it is at first: closed with "-" and open with "+", as Obsidian has it. */
export type Fold = "" | "-" | "+";

export interface Note {
  readonly kind: NoteKind;
  readonly fold: Fold;
  readonly title: readonly PhrasingContent[];
  readonly body: readonly RootContent[];
}

export interface Answer {
  readonly question: readonly PhrasingContent[];
  readonly body: readonly RootContent[];
}

/** One step of a walkthrough. What it says can show code and all else that a line of its own can. */
export interface Step {
  readonly title: readonly PhrasingContent[];
  readonly body: readonly RootContent[];
}

/** A block at the top of a text, with the comment above it when that belongs to it. */
export interface Part {
  readonly node: RootContent;
  readonly comment?: RootContent;
  readonly note?: Note;
  readonly answer?: Answer;
  readonly steps?: readonly Step[];
  /** What a table is shown as. */
  readonly look?: TableLook;
}

export const ANSWER = "<!-- answer -->";
export const WALKTHROUGH = "<!-- walkthrough -->";
/** What an answer without one says. */
export const UNANSWERED = "Not answered yet";

const isAnswerSign = (html: string) => /^<!--\s*answer\s*-->$/i.test(html);

const isWalkthroughSign = (html: string) =>
  /^<!--\s*walkthrough\s*-->$/i.test(html);

const NOTE =
  /^\[!(note|tip|important|warning|caution)\]([-+]?)(?:[ \t]+|(?=\n)|$)/i;

const holdsLine = (node: PhrasingContent): boolean =>
  node.type === "break" ||
  ("value" in node && node.value.includes("\n")) ||
  ("children" in node && node.children.some(holdsLine));

const words = (value: string): PhrasingContent[] =>
  value ? [{ type: "text", value }] : [];

/** What a quote says as a note, or nothing when it is only a quote. */
function noteIn({ children }: Blockquote, text: string): Note | undefined {
  const [first, ...rest] = children;
  if (first?.type !== "paragraph") return undefined;
  const [sign, ...others] = first.children;
  if (sign?.type !== "text") return undefined;
  const [found, kind, fold] = NOTE.exec(sign.value) ?? [];
  // Whoever wrote a backslash before it wants the words. The parser can tell no position of a part of a line.
  if (!found || !text.startsWith(found.trimEnd(), first.position?.start.offset))
    return undefined;
  const all = [...words(sign.value.slice(found.length)), ...others];
  const at = all.findIndex(
    (node) =>
      node.type === "break" ||
      (node.type === "text" && node.value.includes("\n")),
  );
  let title = all;
  let lead: PhrasingContent[] = [];
  if (at >= 0) {
    const end = all[at];
    const value = end.type === "text" ? end.value : "\n";
    const line = value.indexOf("\n");
    title = [...all.slice(0, at), ...words(value.slice(0, line))];
    lead = [...words(value.slice(line + 1)), ...all.slice(at + 1)];
  }
  if (title.some(holdsLine)) return undefined;
  const start: Paragraph[] =
    lead.length > 0 ? [{ type: "paragraph", children: lead }] : [];
  return {
    kind: kind.toLowerCase() as NoteKind,
    fold: fold as Fold,
    title,
    body: [...start, ...rest],
  };
}

/** The question of an answer is its first line, when all of that is bold. */
function answerOf({ children }: Blockquote): Answer {
  const [first, ...rest] = children;
  const line = first?.type === "paragraph" ? first.children : [];
  const [question, ...others] = line;
  return question?.type === "strong" && others.length === 0
    ? { question: question.children, body: rest }
    : { question: [], body: children };
}

/** The title of a step is the bold start of its first line, when that ends there or is a sentence. */
function stepOf({ children }: ListItem): Step {
  const [first, ...rest] = children;
  const none = { title: [], body: children };
  if (first?.type !== "paragraph") return none;
  const [title, next, ...others] = first.children;
  if (title?.type !== "strong") return none;
  if (!next) return { title: title.children, body: rest };
  const isBreak = next.type === "break";
  const [blank] = (next.type === "text" && /^\s+/.exec(next.value)) || [""];
  const isSentence = /[.:!?]$/.test(plainWords(title)) && blank !== "";
  if (!isBreak && !blank.includes("\n") && !isSentence) return none;
  const start =
    next.type === "text" ? words(next.value.slice(blank.length)) : [];
  const line: Paragraph = {
    type: "paragraph",
    children: [...start, ...others],
  };
  return {
    title: title.children,
    body: line.children.length > 0 ? [line, ...rest] : rest,
  };
}

/** The steps of a numbered list. One that begins elsewhere, or has tasks, stays a list. */
function stepsIn({ ordered, start, children }: List) {
  const isPlain = children.every(({ checked }) => typeof checked !== "boolean");
  return ordered && (start ?? 1) === 1 && isPlain
    ? children.map(stepOf)
    : undefined;
}

/** The blocks at the top of a text. Only there is something a note or an answer. */
export function partsOf({ children }: Root, text: string): readonly Part[] {
  const parts: Part[] = [];
  for (let at = 0; at < children.length; at += 1) {
    const node = children[at];
    const next = children[at + 1];
    if (
      node.type === "html" &&
      isAnswerSign(node.value.trim()) &&
      next?.type === "blockquote"
    ) {
      parts.push({ node: next, comment: node, answer: answerOf(next) });
      at += 1;
    } else if (
      node.type === "html" &&
      next?.type === "table" &&
      lookIn(node.value)
    ) {
      parts.push({ node: next, comment: node, look: lookIn(node.value) });
      at += 1;
    } else if (
      node.type === "html" &&
      isWalkthroughSign(node.value.trim()) &&
      next?.type === "list" &&
      stepsIn(next)
    ) {
      parts.push({ node: next, comment: node, steps: stepsIn(next) });
      at += 1;
    } else
      parts.push({
        node,
        note: node.type === "blockquote" ? noteIn(node, text) : undefined,
      });
  }
  return parts;
}

/** The first sentence, when it is so short that it is the answer by itself, such as "Yes." or "Not in this release." */
const VERDICT = /^(?:[^\s.!?。]|\s(?=\S)|[.?](?=\S)){1,32}[.!。](?:\s+|$)/u;

/** How many letters at the start of an answer are drawn large. Words that are bold count only as a whole. */
export function verdictIn(text: string, isBold: boolean) {
  const length = VERDICT.exec(text)?.[0].length ?? 0;
  return isBold && length < text.length ? 0 : length;
}

const FACT = /^([^\s:][^:\n]{0,29}):(?=\s|$)/;
const CONFIDENCE = /^confidence:\s*(low|medium|high)\s*$/i;

/** How long the name of a fact is with its colon, such as in "Decided: 11 December". Any other line is none. */
export function factIn(text: string) {
  const [name] = FACT.exec(text) ?? [];
  if (!name) return undefined;
  const confidence = CONFIDENCE.exec(text)?.[1].toLowerCase();
  return { name: name.length, confidence };
}

/** An element of its own among those that Markdown makes. */
const element = (
  hName: string,
  hProperties: Readonly<Record<string, string>>,
  children: readonly unknown[],
) =>
  // The one that makes elements takes any node that says what it becomes.
  ({ type: "box", data: { hName, hProperties }, children }) as unknown;

function drawnNote({ kind, fold, title, body }: Note) {
  const name = title.length > 0 ? title : words(noteKinds[kind].name);
  if (!fold)
    return element("aside", { dataNote: kind }, [
      element("div", {}, [element("div", { dataTitle: "" }, name), ...body]),
    ]);
  return element("details", { dataNote: kind, dataFold: fold }, [
    element("summary", { dataTitle: "" }, name),
    element("div", {}, body),
  ]);
}

function drawnVerdict(paragraph: Paragraph) {
  const [first, ...rest] = paragraph.children;
  const isBold = first?.type === "strong" && first.children.length === 1;
  const text = isBold ? first.children[0] : first;
  if (text?.type !== "text") return paragraph;
  const length = verdictIn(text.value, isBold);
  if (length === 0) return paragraph;
  const verdict = words(text.value.slice(0, length));
  const others = words(text.value.slice(length));
  return {
    ...paragraph,
    children: [
      element("span", { dataVerdict: "" }, verdict),
      ...others,
      ...rest,
    ],
  };
}

function drawnFact(item: ListItem) {
  const [line, ...others] = item.children;
  const text = line?.type === "paragraph" ? line.children[0] : undefined;
  const isPlain = item.checked === null || item.checked === undefined;
  if (others.length > 0 || text?.type !== "text" || !isPlain) return undefined;
  const { children } = line as Paragraph;
  const fact = factIn(text.value);
  if (!fact) return undefined;
  const confidence = children.length === 1 ? fact.confidence : undefined;
  return {
    ...item,
    spread: false,
    data: { hProperties: confidence ? { dataConfidence: confidence } : {} },
    children: [
      {
        type: "paragraph",
        children: [
          element(
            "span",
            { dataName: "" },
            words(text.value.slice(0, fact.name)),
          ),
          ...words(text.value.slice(fact.name)),
          ...children.slice(1),
        ],
      },
    ],
  };
}

/** The facts of an answer: a list at its end in which each line has a name, such as "Decided: 11 December". */
export function factsIn(node?: RootContent) {
  if (node?.type !== "list" || node.ordered) return undefined;
  const children = node.children.map(drawnFact);
  if (children.includes(undefined)) return undefined;
  return {
    ...(node satisfies List),
    spread: false,
    data: { hProperties: { dataFacts: "" } },
    children,
  };
}

function drawnAnswer({ question, body }: Answer) {
  const facts = factsIn(body.at(-1));
  const [first, ...rest] = facts ? body.slice(0, -1) : body;
  const isOpen = !first;
  const start = first?.type === "paragraph" ? drawnVerdict(first) : first;
  return element(
    "section",
    { dataAnswer: isOpen ? "open" : "given", ariaLabel: "Answer" },
    [
      ...(question.length > 0
        ? [element("div", { dataTitle: "" }, question)]
        : []),
      ...(isOpen
        ? [element("div", { dataUnanswered: "" }, words(UNANSWERED))]
        : [start, ...rest]),
      ...(facts ? [facts] : []),
    ],
  );
}

/** The words of a cell or of anything else, without what marks them. */
const plainWords = (node: {
  value?: string;
  children?: readonly object[];
}): string => node.value ?? node.children?.map(plainWords).join("") ?? "";

/** Which column of a comparison is chosen: the one whose name is bold. */
export const isBoldAlone = (cell?: { children: readonly PhrasingContent[] }) =>
  cell?.children.length === 1 && cell.children[0].type === "strong";

function drawnComparison(table: Table): RootContent {
  const chosen = table.children[0].children.findIndex(isBoldAlone);
  const rows = table.children.map((row, at) => ({
    ...row,
    children: row.children.map((cell, column) => {
      const [first, ...rest] = cell.children;
      const answer =
        at > 0 && column > 0 && first?.type === "text"
          ? answerIn(first.value)
          : undefined;
      const children = answer
        ? [
            element(
              "span",
              { dataSays: answer.says },
              words((first as { value: string }).value.slice(0, answer.length)),
            ),
            ...words((first as { value: string }).value.slice(answer.length)),
            ...rest,
          ]
        : cell.children;
      const hProperties = column === chosen ? { dataChosen: "" } : {};
      return { ...cell, data: { hProperties }, children };
    }),
  }));
  return {
    ...table,
    data: { hProperties: { dataComparison: "" } },
    children: rows,
  } as unknown as RootContent;
}

function drawnTable(table: Table, look: TableLook) {
  if (!isDrawn(look)) return drawnComparison(table);
  const words: TableWords = {
    rows: table.children.map(({ children }) =>
      children.map((cell) => plainWords(cell as { value?: string })),
    ),
    hrefs: table.children.slice(1).map(({ children }) =>
      children
        .flatMap((cell) => cell.children)
        .map((one) => (one.type === "link" ? one.url : undefined))
        .find(recordAt),
    ),
  };
  // Whoever draws it shows the table when what is in it cannot be drawn.
  return element(
    "figure",
    { dataLook: look, dataWords: JSON.stringify(words) },
    [table],
  );
}

const drawnSteps = (steps: readonly Step[]) =>
  element(
    "ol",
    { dataSteps: "" },
    steps.map(({ title, body }) =>
      element("li", {}, [
        ...(title.length > 0 ? [element("div", { dataTitle: "" }, title)] : []),
        ...body,
      ]),
    ),
  );

/** Puts the notes, the answers, the walkthroughs and the looks of the tables of a text into its tree as what they are drawn with. */
export function drawBoxes(tree: Root, text: string) {
  tree.children = partsOf(tree, text).map(
    ({ node, note, answer, steps, look }) => {
      if (note) return drawnNote(note);
      if (answer) return drawnAnswer(answer);
      if (steps) return drawnSteps(steps);
      return look ? drawnTable(node as Table, look) : node;
    },
  ) as RootContent[];
}
