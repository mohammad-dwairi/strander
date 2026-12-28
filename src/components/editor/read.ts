import type {
  ListItem,
  Node as Syntax,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from "mdast";
import type { Mark, Node } from "prosemirror-model";
import {
  type Answer,
  factsIn,
  type Note,
  partsOf,
  type Step,
} from "../markdown/boxes";
import { isLive } from "../markdown/live";
import type { TableLook } from "../markdown/tableLooks";
import { isScreenBreak } from "../markdown/screens";
import { marks, nodes, schema, taskAttrs } from "./schema";
import { tableOf } from "./table";

/** Where a block came from, so that one that nobody changed is written back sign for sign. */
export interface Origin {
  readonly source: string;
  /** What stood between it and the block after it. */
  readonly gap: string;
  readonly next?: Node;
}

export interface Opened {
  readonly doc: Node;
  /** The blocks at the top, by what they are read into. */
  readonly origins: ReadonlyMap<Node, Origin>;
  /** The addresses that links and images anywhere in the text can name. */
  readonly definitions: string;
}

export interface ReadOptions {
  /** Whether each line of a paragraph stays one, as it does in a text that was never written as Markdown. */
  readonly keepsLines: boolean;
  /** Whether a link that stands alone is drawn as what it leads to, when Strander has that. */
  readonly hasLive: boolean;
}

/** A block that has more in it than the editor can hold. It is kept whole as it was written. */
class NoPlace extends Error {}

const drawsNothing = ["definition", "footnoteDefinition", "html"];

/** The words of a link without the signs of their marks. */
const wordsOf = (node: PhrasingContent): string =>
  "children" in node
    ? node.children.map(wordsOf).join("")
    : "value" in node
      ? node.value
      : ("alt" in node && node.alt) || " ";

/** A paragraph that is nothing but a link to something of Strander. */
function linkAlone({ children }: Paragraph) {
  const [link, ...others] = children;
  if (link?.type !== "link" || others.length > 0 || !isLive(link.url))
    return undefined;
  const { url: href, title = null } = link;
  const words = wordsOf(link).replace(/\s+/g, " ").trim();
  return nodes.live.create({ href, words, title });
}

/** Reads what the parser of Strander's Markdown made of a text into what the editor shows. */
export function open(
  text: string,
  root: Root,
  { keepsLines, hasLive }: ReadOptions,
): Opened {
  const start = (node: Syntax) => node.position!.start.offset!;
  const end = (node: Syntax) => node.position!.end.offset!;
  const written = (node: Syntax) => text.slice(start(node), end(node));

  /** Text as it was written. The lines of one inside a list or a quote start with signs that are not its own. */
  function asWritten(node: Syntax, isInside: boolean) {
    const source = written(node);
    if (isInside && source.includes("\n")) throw new NoPlace();
    return source;
  }

  function inline(
    content: readonly PhrasingContent[],
    outer: readonly Mark[],
    isInside: boolean,
  ): Node[] {
    const within = (node: { children: PhrasingContent[] }, mark: Mark) =>
      inline(node.children, mark.addToSet(outer), isInside);
    const words = (value: string, of = outer) =>
      value ? [schema.text(value, of)] : [];
    return content.flatMap((node): Node[] => {
      switch (node.type) {
        case "text": {
          if (!keepsLines) return words(node.value.replaceAll("\n", " "));
          return node.value
            .split("\n")
            .flatMap((line, place) => [
              ...(place > 0
                ? [nodes.line_end.create({ isSoft: true }, null, outer)]
                : []),
              ...words(line),
            ]);
        }
        case "strong":
          return within(node, marks.strong.create());
        case "emphasis":
          return within(node, marks.emphasis.create());
        case "delete":
          return within(node, marks.strike.create());
        case "inlineCode":
          return words(node.value, marks.code.create().addToSet(outer));
        case "break":
          return [nodes.line_end.create(null, null, outer)];
        case "link": {
          // An address without signs around it is a link wherever it stands. The parser finds some only afterwards, and
          // tells no position of these.
          if (!node.position || !/^[<[]/.test(written(node)))
            return inline(node.children, outer, isInside);
          const { url: href, title = null } = node;
          return within(node, marks.link.create({ href, title }));
        }
        default:
          return words(
            asWritten(node, isInside),
            marks.literal.create().addToSet(outer),
          );
      }
    });
  }

  function item({ checked = null, children }: ListItem) {
    const content = blocks(children, true);
    const [first] = content;
    // A task without words is no task to Markdown.
    const blank =
      checked === null && first?.type === nodes.paragraph
        ? /^\[([ xX])\]$/.exec(first.textContent)
        : null;
    if (blank)
      return nodes.list_item.create(taskAttrs(blank[1] !== " "), [
        nodes.paragraph.create(),
        ...content.slice(1),
      ]);
    return nodes.list_item.create(taskAttrs(checked), content);
  }

  function table({ align, children }: Table, look?: TableLook) {
    const width = children[0].children.length;
    // What stands beside the last column is not drawn, and has no place here.
    if (children.some((row) => row.children.length > width))
      throw new NoPlace();
    return tableOf(
      children.map((row) =>
        row.children.map((cell, column) =>
          nodes.table_cell.create(
            { align: align?.[column] ?? null },
            inline(cell.children, [], true),
          ),
        ),
      ),
      look,
    );
  }

  function block(node: RootContent, isInside: boolean, isInStep = false): Node {
    switch (node.type) {
      case "paragraph": {
        const isTop = !isInside || isInStep;
        const alone = hasLive && isTop ? linkAlone(node) : undefined;
        if (alone) return alone;
        return nodes.paragraph.create(
          null,
          inline(node.children, [], isInside),
        );
      }
      case "heading":
        return nodes.heading.create(
          { level: node.depth },
          inline(node.children, [], isInside),
        );
      case "blockquote":
        return nodes.blockquote.create(null, blocks(node.children, true));
      case "list": {
        const isLoose =
          (node.spread ?? false) || node.children.some(({ spread }) => spread);
        const items = node.children.map(item);
        return node.ordered
          ? nodes.ordered_list.create(
              { isLoose, start: node.start ?? 1 },
              items,
            )
          : nodes.bullet_list.create({ isLoose }, items);
      }
      case "code":
        return nodes.code_block.create(
          { language: node.lang ?? null, meta: node.meta ?? null },
          node.value ? schema.text(node.value) : null,
        );
      case "table":
        return table(node);
      case "thematicBreak":
        return nodes.rule.create();
      case "html":
        // Within a list or a quote it is only a comment, because a screen never starts there.
        if (!isInside && isScreenBreak(node.value))
          return nodes.screen_break.create();
        return sourceOf(node, asWritten(node, isInside));
      default:
        return sourceOf(node, asWritten(node, isInside));
    }
  }

  const sourceOf = ({ type }: Syntax, source: string) =>
    nodes.source.create(
      { isDrawn: !drawsNothing.includes(type) },
      source ? schema.text(source) : null,
    );

  const blocks = (content: readonly RootContent[], isInside: boolean) =>
    content.length > 0
      ? content.map((node) => block(node, isInside))
      : [nodes.paragraph.create()];

  /** The start of a block with the blanks before it, which can say what it is. */
  function startOfLines(node: Syntax) {
    const line = text.lastIndexOf("\n", start(node) - 1) + 1;
    return text.slice(line, start(node)).trim() ? start(node) : line;
  }

  const noteOf = ({ kind, fold, title, body }: Note) =>
    nodes.note.create({ kind, fold }, [
      nodes.note_title.create(null, inline(title, [], true)),
      ...blocks(body, true),
    ]);

  const walkthroughOf = (steps: readonly Step[]) =>
    nodes.walkthrough.create(
      null,
      steps.map(({ title, body }) =>
        nodes.step.create(null, [
          nodes.step_title.create(null, inline(title, [], true)),
          ...body.map((node) => block(node, true, true)),
        ]),
      ),
    );

  function answerOf({ question, body }: Answer) {
    // The place where the answer is written is there before anybody wrote one.
    const isOpen = body.length === 1 && factsIn(body[0]) !== undefined;
    return nodes.answer.create(null, [
      nodes.question.create(null, inline(question, [], true)),
      ...(isOpen ? [nodes.paragraph.create()] : []),
      ...blocks(body, true),
    ]);
  }

  const top = partsOf(root, text).map(
    ({ node, comment, note, answer, steps, look }) => {
      const first = comment ?? node;
      const source = text.slice(startOfLines(first), end(node));
      try {
        const read = note
          ? noteOf(note)
          : answer
            ? answerOf(answer)
            : steps
              ? walkthroughOf(steps)
              : look
                ? table(node as Table, look)
                : block(node, false);
        return { first, node, source, read };
      } catch (error) {
        if (!(error instanceof NoPlace)) throw error;
        return { first, node, source, read: sourceOf(node, source) };
      }
    },
  );
  const origins = new Map(
    top.map(({ node, source, read }, place): [Node, Origin] => {
      const next = top[place + 1];
      const gap = next ? text.slice(end(node), startOfLines(next.first)) : "";
      return [read, { source, gap, next: next?.read }];
    }),
  );
  const definitions = root.children
    .filter(({ type }) => type === "definition")
    .map(written)
    .join("\n\n");
  const read = top.map(({ read }) => read);
  return {
    doc: nodes.doc.create(
      null,
      read.length > 0 ? read : nodes.paragraph.create(),
    ),
    origins,
    definitions,
  };
}
