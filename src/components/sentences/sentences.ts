/** A sentence of a line, and where it is in it. */
export interface Sentence {
  readonly from: number;
  readonly to: number;
  /** Its letters alone, so that it is the same with other signs of Markdown or other spaces around them. */
  readonly letters: string;
}

const starts = /^\s*(?:(?:[-*+>]|\d+[.)]|#{1,6})\s+)*(?:\[[ xX]\]\s+)?/;

const sentence = /\S.*?(?:[.!?](?=\s)|$)/g;

/** The sentences of one line, without what makes a list or a heading of it. */
export function sentencesOf(line: string): Sentence[] {
  const start = starts.exec(line)![0].length;
  return [...line.slice(start).matchAll(sentence)].flatMap(
    ({ 0: words, index }) => {
      const letters = words.replace(/[^\p{L}\p{N}]+/gu, "");
      const from = start + index;
      return letters ? [{ from, to: from + words.length, letters }] : [];
    },
  );
}

/** A line that ends without a break of its own goes on in the next one, as in Markdown. */
const softBreak =
  /(?<=\S)\n(?=[^\n\S]*[\p{L}\p{N}(“"*_`[])(?!\s*(?:[*-]|\d+[.)])\s)/gu;

/** The letters of every sentence that is in a text and not in the one before it. */
export function newSentences(before: string, after: string): string[] {
  const all = (text: string) =>
    text
      .replace(softBreak, " ")
      .split("\n")
      .flatMap((line) => sentencesOf(line).map(({ letters }) => letters));
  const known = new Set(all(before));
  return all(after).filter((letters) => !known.has(letters));
}
