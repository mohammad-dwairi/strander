import type {
  BlockContent,
  Blockquote,
  Link,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
} from "mdast";
import { gfmStrikethroughToMarkdown } from "mdast-util-gfm-strikethrough";
import { gfmTableToMarkdown } from "mdast-util-gfm-table";
import { gfmTaskListItemToMarkdown } from "mdast-util-gfm-task-list-item";
import {
  defaultHandlers,
  type Options,
  toMarkdown,
} from "mdast-util-to-markdown";
import { Fragment, type Mark, type Node } from "prosemirror-model";
import { ANSWER, WALKTHROUGH } from "../markdown/boxes";
import { shownAs } from "../markdown/live";
import { commentOf, lookIn, type TableLook } from "../markdown/tableLooks";
import { SCREEN_BREAK } from "../markdown/screens";
import type { Origin } from "./read";
import { isList, marks, nodes } from "./schema";

/** An address in a text that is written already, with what follows it up to the next blank. */
const addresses = /(?:https?:\/\/|www\.)[^\s<]+/gi;
/** What is certainly a part of an address, and the end of a sentence after it. */
const wholeAddress =
  /^(https?:\/\/[\w.~:/?#@!$&'()*+,;=%-]*[\w/=&%#+-]|www\.[\w./-]*[\w/])([.,:;!?)'"]*)$/i;

/**
 * Text without the signs that keep it from being read as Markdown in an address, which is read with every sign in it.
 */
const text: NonNullable<Options["handlers"]>["text"] = (
  node,
  parent,
  state,
  info,
) => {
  const safe = defaultHandlers.text(node, parent, state, info);
  // The words of a link hold no other link.
  if (parent?.type === "link") return safe;
  return (
    safe
      // The first letter and the last become signs beside some marks, and then the `_` beside them is one too.
      .replace(/(?<=^[\p{L}\p{N}])_|(?<!\\)_(?=[\p{L}\p{N}]$)/gu, "\\_")
      .replace(addresses, (written, at: number, all: string) => {
        const [, address, end] =
          wholeAddress.exec(written.replace(/\\([!-/:-@[-`{-~])/g, "$1")) ?? [];
        // One that is not clear is no address at all, so that its signs are its own.
        if (!address || /&#?\w+;/.test(address + end))
          return written.replace(/:(?=\/\/)|(?<=www)\./gi, "\\$&");
        const before = all[at - 1] ?? info.before;
        const after = all[at + written.length] ?? info.after;
        const isAlone = /^[\s(]?$/.test(before) && /^\s?$/.test(after);
        if (isAlone) return address + end;
        if (/^www/i.test(address)) return written.replace(".", "\\.");
        // A backslash before it would take the first sign for a letter.
        const slash = /(?<!\\)(?:\\\\)*\\$/.test(all.slice(0, at)) ? "\\" : "";
        return `${slash}<${address}>${end}`;
      })
  );
};

const options: Options = {
  bulletOther: "+",
  fences: true,
  listItemIndent: "one",
  rule: "-",
  // The comment that says what a quote is stands right above it.
  join: [
    (one, other) =>
      one.type === "html" &&
      (other.type === "blockquote"
        ? one.value === ANSWER
        : other.type === "list"
          ? one.value === WALKTHROUGH
          : other.type === "table" && lookIn(one.value))
        ? 0
        : undefined,
  ],
  extensions: [
    gfmStrikethroughToMarkdown(),
    // Another word in one row changes no other row.
    gfmTableToMarkdown({ tablePipeAlign: false }),
    gfmTaskListItemToMarkdown(),
  ],
  handlers: { text },
};

interface Piece {
  /** Its text, or nothing for the end of a line. */
  readonly text?: string;
  readonly isSoft?: boolean;
  readonly marks: readonly Mark[];
}

const isBlank = ({ text }: Piece) => text === undefined || !text.trim();
/** Whether it is written with its own signs around it, so that a blank in it is a part of it. */
const isWhole = ({ marks: on }: Piece) =>
  on.some(({ type }) => type === marks.code || type === marks.literal);

/**
 * The pieces of a line, without the marks on the blanks at the edges of marked words: Markdown takes `**bold **` for no
 * mark at all.
 */
function piecesOf(content: Fragment): readonly Piece[] {
  const pieces: Piece[] = [];
  content.forEach((node) => {
    if (!node.isText) {
      pieces.push({ isSoft: node.attrs.isSoft as boolean, marks: node.marks });
      return;
    }
    const piece = { text: node.text!, marks: node.marks };
    if (isWhole(piece)) pieces.push(piece);
    else
      for (const text of node.text!.split(/^(\s+)|(\s+)$/))
        if (text) pieces.push({ text, marks: node.marks });
  });
  const isEdge = (piece: Piece) => isBlank(piece) && !isWhole(piece);
  const first = pieces.findIndex((piece) => !isEdge(piece));
  const last = pieces.findLastIndex((piece) => !isEdge(piece));
  const within = pieces.slice(Math.max(0, first), last + 1);
  return within.map((piece, place) => {
    if (!isEdge(piece)) return piece;
    const before = within.slice(0, place).findLast((other) => !isEdge(other));
    const after = within.slice(place).find((other) => !isEdge(other));
    const shared = piece.marks.filter(
      (mark) => mark.isInSet(before!.marks) && mark.isInSet(after!.marks),
    );
    return { ...piece, marks: shared };
  });
}

function leaf({ text, isSoft }: Piece, on: Mark | undefined): PhrasingContent {
  if (text === undefined)
    return isSoft ? { type: "text", value: "\n" } : { type: "break" };
  if (on?.type === marks.literal) return { type: "html", value: text };
  if (on) return { type: "inlineCode", value: text };
  return { type: "text", value: text };
}

/** Marked pieces as the tree that Markdown is, where the mark that goes on longest is around the others. */
function nest(pieces: readonly Piece[]): PhrasingContent[] {
  const out: PhrasingContent[] = [];
  for (let at = 0; at < pieces.length;) {
    const piece = pieces[at];
    const inner = piece.marks.find(
      ({ type }) => type === marks.literal || type === marks.code,
    );
    const runs = piece.marks
      .filter((mark) => mark !== inner)
      .map((mark) => {
        const rest = pieces.slice(at);
        const length = rest.findIndex((other) => !mark.isInSet(other.marks));
        return { mark, length: length < 0 ? rest.length : length };
      });
    const longest = runs.reduce<(typeof runs)[number] | undefined>(
      (one, other) => (one && one.length >= other.length ? one : other),
      undefined,
    );
    if (!longest) {
      const next = leaf(piece, inner);
      const last = out.at(-1);
      if (next.type === "text" && last?.type === "text")
        last.value += next.value;
      else out.push(next);
      at += 1;
      continue;
    }
    const { mark, length } = longest;
    const children = nest(
      pieces.slice(at, at + length).map((within) => ({
        ...within,
        marks: mark.removeFromSet(within.marks),
      })),
    );
    if (mark.type === marks.link)
      out.push({
        type: "link",
        url: mark.attrs.href as string,
        title: mark.attrs.title as string | null,
        children: children as [],
      });
    else if (mark.type === marks.strong) out.push({ type: "strong", children });
    else if (mark.type === marks.emphasis)
      out.push({ type: "emphasis", children });
    else out.push({ type: "delete", children });
    at += length;
  }
  return out;
}

/** A paragraph. A link that is all of it says that it stays one, because it would be read as a live part. */
function paragraph(node: Node): Paragraph {
  const children = inline(node);
  const [link, ...others] = children;
  if (link?.type === "link" && others.length === 0)
    link.url = shownAs(link.url, "link");
  return { type: "paragraph", children };
}

const inline = (node: Node) => nest(piecesOf(node.content));

/** Whether a block says nothing, so that Markdown has no way to write it. */
function isNothing(node: Node): boolean {
  const isLine = node.type === nodes.paragraph || node.type === nodes.heading;
  if (isLine) return piecesOf(node.content).length === 0;
  if (node.type === nodes.source) return !node.textContent.trim();
  return (
    node.type === nodes.blockquote && node.content.content.every(isNothing)
  );
}

const blocksOf = (node: Node) =>
  node.content.content
    .filter((child) => !isNothing(child))
    .map((child) => block(child) as BlockContent);

function item(node: Node): ListItem {
  const isDone = node.attrs.isDone as boolean | null;
  const children = blocksOf(node);
  const isTask = isDone !== null;
  // The sign of a task stands before words, so one without any gets it as its words.
  if (isTask && children[0]?.type !== "paragraph") {
    const sign: PhrasingContent = {
      type: "html",
      value: isDone ? "[x]" : "[ ]",
    };
    children.unshift({ type: "paragraph", children: [sign] });
    return { type: "listItem", spread: false, children };
  }
  return { type: "listItem", checked: isDone, spread: false, children };
}

/** A note as the quote that it is elsewhere, with its kind and its title in the first line. */
function note({ attrs, content }: Node): Blockquote {
  const [title, ...others] = content.content;
  const [first, ...rest] = others.filter((child) => !isNothing(child));
  const words = inline(title);
  const isLine = first?.type === nodes.paragraph;
  const sign = `[!${(attrs.kind as string).toUpperCase()}]${attrs.fold as string}`;
  const line: Paragraph = {
    type: "paragraph",
    children: [
      { type: "html", value: words.length > 0 ? `${sign} ` : sign },
      ...words,
      ...(isLine
        ? [{ type: "text", value: "\n" } as const, ...inline(first)]
        : []),
    ],
  };
  const body = isLine || !first ? rest : [first, ...rest];
  return {
    type: "blockquote",
    children: [line, ...body.map((child) => block(child) as BlockContent)],
  };
}

/** A step as the item that it is elsewhere, with its title in a bold line. */
function step({ content }: Node): ListItem {
  const [title, ...body] = content.content;
  const words = inline(title);
  const line: Paragraph = {
    type: "paragraph",
    children: [{ type: "strong", children: words }],
  };
  return {
    type: "listItem",
    spread: true,
    children: [
      ...(words.length > 0 ? [line] : []),
      ...body
        .filter((child) => !isNothing(child))
        .map((child) => block(child) as BlockContent),
    ],
  };
}

function answer({ content }: Node): Blockquote {
  const [question, ...body] = content.content;
  const words = inline(question);
  const line: Paragraph = {
    type: "paragraph",
    children: [{ type: "strong", children: words }],
  };
  return {
    type: "blockquote",
    children: [
      ...(words.length > 0 ? [line] : []),
      ...body
        .filter((child) => !isNothing(child))
        .map((child) => block(child) as BlockContent),
    ],
  };
}

function block(node: Node): RootContent {
  const { type, attrs } = node;
  switch (type) {
    case nodes.paragraph:
    case nodes.note_title:
    case nodes.question:
    case nodes.step_title:
      return paragraph(node);
    case nodes.note:
      return note(node);
    case nodes.answer:
      return answer(node);
    case nodes.walkthrough:
      return {
        type: "list",
        ordered: true,
        spread: true,
        start: 1,
        children: node.content.content.map(step),
      };
    case nodes.heading: {
      const depth = attrs.level as 1 | 2 | 3 | 4 | 5 | 6;
      return { type: "heading", depth, children: inline(node) };
    }
    case nodes.blockquote:
      return { type: "blockquote", children: blocksOf(node) };
    case nodes.bullet_list:
    case nodes.ordered_list: {
      const spread = attrs.isLoose as boolean;
      const list: List = {
        type: "list",
        ordered: type === nodes.ordered_list,
        spread,
        children: node.content.content.map(item),
      };
      return list.ordered ? { ...list, start: attrs.start as number } : list;
    }
    case nodes.code_block:
      return {
        type: "code",
        lang: attrs.language as string | null,
        meta: attrs.meta as string | null,
        value: node.textContent,
      };
    case nodes.table:
      return {
        type: "table",
        align: node.child(0).children.map(({ attrs }) => attrs.align as null),
        children: node.children.map((row) => ({
          type: "tableRow",
          children: row.children.map((cell) => ({
            type: "tableCell",
            children: inline(cell),
          })),
        })),
      };
    case nodes.rule:
      return { type: "thematicBreak" };
    case nodes.live: {
      const { href, words, title } = attrs as Record<string, string>;
      const text: PhrasingContent = { type: "text", value: words };
      const link: Link = { type: "link", url: href, title, children: [text] };
      return { type: "paragraph", children: [link] };
    }
    case nodes.screen_break:
      return { type: "html", value: SCREEN_BREAK };
    default:
      return { type: "html", value: node.textContent };
  }
}

/** The comment above a block that says what it is. */
function signAbove({ type, attrs }: Node) {
  if (type === nodes.answer) return ANSWER;
  if (type === nodes.walkthrough) return WALKTHROUGH;
  return attrs.look ? commentOf(attrs.look as TableLook) : undefined;
}

const signOf = (list: string) => /^\s*(?:([-*+])|\d+([.)]))/.exec(list);
const bulletOf = (list?: string) =>
  list === undefined ? undefined : (signOf(list)?.[1] ?? signOf(list)?.[2]);

/** Whether two blocks would be one list, if both had the same signs. A walkthrough has its comment before it. */
const isOneList = (one: Node | undefined, other: Node) =>
  isList(other) &&
  (one?.type === other.type ||
    (one?.type === nodes.walkthrough && other.type === nodes.ordered_list));

/** The text of a walkthrough without the comment above it. */
const listIn = (text: string) => text.replace(/^\s*<!--.*?-->\s*/s, "");

/** Two lists that follow each other are two only when each has a sign of its own. */
function other<Sign extends string>(
  signs: readonly Sign[],
  taken: readonly (string | undefined)[],
) {
  return signs.find((sign) => !taken.includes(sign)) ?? signs[0];
}

/**
 * Whether a block says the same wherever it stands. Code without a fence would become a part of a list before it, and a
 * fence that is not closed takes in what comes after it.
 */
function isFree(node: Node, { source }: Origin) {
  if (node.type !== nodes.code_block) return true;
  const fence = /^ {0,3}(`{3,}|~{3,})/.exec(source)?.[1];
  const last = source.slice(source.lastIndexOf("\n") + 1).trim();
  return (
    fence !== undefined &&
    source.includes("\n") &&
    last.length >= fence.length &&
    last === fence[0].repeat(last.length)
  );
}

const isSame = (one?: Node, other?: Node) =>
  one === other || (!!one && !!other && one.eq(other));

/**
 * Writes what is in the editor as Markdown. A block that nobody changed is written as it was, and a new one always in
 * the same signs.
 */
export function createWriter(origins: ReadonlyMap<Node, Origin>) {
  const read = [...origins];
  const known = new WeakMap<Node, Origin | "new">();
  const made = new WeakMap<Node, { signs: string; text: string }>();

  /** What a block was read from, also one that was changed and is again as it was. */
  function originOf(node: Node) {
    let origin = known.get(node);
    if (!origin) {
      origin =
        origins.get(node) ?? read.find(([one]) => one.eq(node))?.[1] ?? "new";
      known.set(node, origin);
    }
    return origin === "new" ? undefined : origin;
  }

  function make(node: Node, before?: string, after?: string) {
    const bullet = other(["-", "*", "+"], [before, after]);
    const bulletOrdered = other([".", ")"], [before, after]);
    const signs = bullet + bulletOrdered;
    const last = made.get(node);
    if (last?.signs === signs) return last.text;
    const sign = signAbove(node);
    const root: Root = {
      type: "root",
      children: [
        ...(sign ? [{ type: "html", value: sign } as const] : []),
        block(node),
      ],
    };
    const bulletOther = bullet === "+" ? "-" : "+";
    const text = toMarkdown(root, {
      ...options,
      bullet,
      bulletOther,
      bulletOrdered,
    }).trimEnd();
    made.set(node, { signs, text });
    return text;
  }

  return (doc: Node): string => {
    const blocks = doc.content.content.filter((node) => !isNothing(node));
    let written = "";
    let before: { node: Node; text: string; origin?: Origin } | undefined;
    blocks.forEach((node, place) => {
      const next = blocks[place + 1];
      const origin = originOf(node);
      const follows = !!before?.origin && isSame(before.origin.next, node);
      const signBefore = isOneList(before?.node, node)
        ? bulletOf(listIn(before!.text))
        : undefined;
      const isFollowed = !next || isSame(origin?.next, next);
      const canStay =
        origin &&
        (isFree(node, origin) || ((follows || !before) && isFollowed)) &&
        (follows || !signBefore || bulletOf(origin.source) !== signBefore);
      const nextOrigin = next && isList(next) ? originOf(next) : undefined;
      const text = canStay
        ? origin.source
        : make(node, signBefore, bulletOf(nextOrigin?.source));
      const isAsBefore = follows && canStay && before?.origin;
      if (before) written += isAsBefore ? before.origin!.gap || "\n\n" : "\n\n";
      written += text;
      before = { node, text, origin: canStay ? origin : undefined };
    });
    return written;
  };
}

/** A part of a text as Markdown, for the clipboard. */
export const writeBlocks = (content: Fragment) =>
  createWriter(new Map())(nodes.doc.create(null, content));
