import type { ChartKind } from "../chart/readChart";

/** What a table is shown as, beside a table. The comment above it says so, and other programs show the table. */
export type TableLook = "comparison" | DrawnLook;

/** One that is drawn in the place of its cells. */
export type DrawnLook = "phases" | ChartKind;

const signs: Readonly<Record<TableLook, string>> = {
  comparison: "comparison",
  bars: "chart: bars",
  line: "chart: line",
  numbers: "chart: numbers",
  phases: "phases",
};

/** The comment that says it, right above the table. */
export const commentOf = (look: TableLook) => `<!-- ${signs[look]} -->`;

/** What a comment says that the table below it is shown as, or nothing for any other. */
export function lookIn(html: string): TableLook | undefined {
  const sign = /^<!--\s*(.*?)\s*-->$/s
    .exec(html.trim())?.[1]
    .toLowerCase()
    .replace(/\s*:\s*/, ": ");
  return (Object.keys(signs) as TableLook[]).find(
    (look) => signs[look] === sign,
  );
}

export const isDrawn = (look?: TableLook | null): look is DrawnLook =>
  !!look && look !== "comparison";

/** What a cell of a comparison begins with when it answers with one word, and how long that is. */
export function answerIn(text: string) {
  const [, word] = /^(yes|no|partly)(?=$|[\s]*[,.;:(–—])/i.exec(text) ?? [];
  if (!word) return undefined;
  return {
    says: word.toLowerCase() as "yes" | "no" | "partly",
    length: word.length,
  };
}
