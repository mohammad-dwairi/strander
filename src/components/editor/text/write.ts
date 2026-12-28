import type { Root } from "mdast";
import { toMarkdown } from "mdast-util-to-markdown";
import type { Fragment, Node } from "prosemirror-model";
import { isList, nodes } from "../schema";
import type { Origin } from "./read";
import {
  block,
  bulletOf,
  isFree,
  isOneList,
  listIn,
  other,
  signAbove,
} from "./write-block";
import { isNothing, options } from "./write-words";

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
