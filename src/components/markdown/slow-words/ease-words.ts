import type { Element, Parents, RootContent } from "hast";
import {
  change,
  countOf,
  isLookedUp,
  joins,
  lookedUp,
  toOtherSide,
  turns,
} from "./slow-words";

/** A character of a word: a line can end at any other. */
const inWord = "[^ \\t\\n\\u200b]";

const longWord = new RegExp(`(${inWord}{51,})`, "u");

/** What belongs to the character before it: a mark, a joiner, the second half of a flag, a skin tone and a tag. */
const tied = "\\p{M}\\u200d\\p{RI}\\u{1f3fb}-\\u{1f3ff}\\u{e0020}-\\u{e007f}";

const sign = "[^\\p{L}\\p{M}\\u200d]";

/**
 * What a word of letters that join is cut into. These change their shape at a cut, so it is after a sign, such as those
 * of an address, and between two letters only where there is none. WebKit ends a line between the words of Thai and its
 * like by itself, and a cut would end it inside one, so up to a thousand of their letters stay together, with the signs
 * after them, which can close a sentence.
 */
const joined = new RegExp(
  [
    "[^]{1,50}$",
    `[^]{0,49}${sign}(?![${tied}])`,
    `[^]{0,49}?[${lookedUp}]{1,1000}(?![\\p{M}\\u200d])(?:${sign}{1,50}(?![${tied}]))?`,
    `[^]{1,50}(?<!\\u200d)(?![${tied}])`,
    "[^]{1,50}",
  ].join("|"),
  "gu",
);

/** The parts of a long word, whose marks stay with their letters. */
const partsOf = (word: string) =>
  word.match(joins.test(word) ? joined : /[^]{1,1000}(?!\p{M})|[^]{1,1000}/gu)!;

/**
 * How long WebKit takes to find where the lines of a text can end, in tenths of a millisecond, for the two things that
 * nobody writes much of. A word that mixes Thai with a script that joins, or with marks, takes long at each change, and
 * one that mixes it with Latin a tenth of that. What goes to and fro between the two directions takes the square of its
 * changes: a megabyte of single words did for a minute.
 */
function effortOf(text: string) {
  const words = isLookedUp.test(text) ? text.split(/[ \t\n\u200b]/) : [];
  const mixed = words.reduce(
    (sum, word) => sum + countOf(change, word) * (joins.test(word) ? 10 : 1),
    0,
  );
  const directions = 2 * countOf(toOtherSide, text) + 4 * countOf(turns, text);
  return mixed + directions ** 2 / 300_000;
}

const MOST_EFFORT = 20_000;

/** Whether WebKit would hold the window to lay a text out without the line ends that `easeWords` puts into it. */
export const isSlow = (text: string) =>
  effortOf(text) > MOST_EFFORT ||
  text
    .split(longWord)
    .some((word, place) => place % 2 === 1 && partsOf(word).length > 1);

const lineEnd: Element = {
  type: "element",
  tagName: "wbr",
  properties: {},
  children: [],
};

/**
 * Changes a tree so that its words do not hold the window when they are laid out, and throws when they would all the same.
 *
 * To end a line inside a word, WebKit tries one place after another and shapes the letters before it anew each time. So a
 * line may also end after each thousand characters of a word, or fifty at most of one whose letters join: a word of that
 * length is an address, an image written out, or made to be slow. 32,000 Arabic letters held the window for half a second, as many letters
 * with an accent each for 7, and Arabic with a Thai letter after each fifty for a minute.
 */
export function easeWords(tree: Parents) {
  let effort = 0;
  function ease(parent: Parents) {
    parent.children = (parent.children as RootContent[]).flatMap(
      (child): RootContent[] => {
        if ("children" in child) ease(child);
        if (!("value" in child)) return [child];
        effort += effortOf(child.value);
        // The long words are at the odd places.
        return child.value.split(longWord).flatMap((piece, place) =>
          (place % 2 === 0 ? [piece] : partsOf(piece)).flatMap(
            (value, part) => {
              const text = { ...child, value };
              return part === 0 ? [text] : [lineEnd, text];
            },
          ),
        );
      },
    ) as typeof parent.children;
  }
  ease(tree);
  if (effort > MOST_EFFORT)
    throw new RangeError("The text takes too long to lay out.");
}
