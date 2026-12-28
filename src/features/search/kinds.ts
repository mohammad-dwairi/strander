import type { ActionId } from "../../components/keymap/actions";

/** What can be looked for, in the order of the tabs. */
export const searchKinds = {
  all: {
    name: "All",
    action: "searchAll",
    ask: "Search everything",
    nothing: "Nothing has that.",
  },
  items: {
    name: "Plans and documents",
    ask: "Words in plans, documents, canvases and pages",
    nothing: "No plan, document or canvas has that.",
    one: "item",
  },
  tickets: {
    name: "Trackers",
    ask: "Words in trackers, or a name such as PAY-12",
    nothing: "No ticket has that.",
    one: "result",
  },
  files: {
    name: "Files",
    action: "findFile",
    ask: "Name of a file",
    nothing: "No file has that name.",
    one: "file",
  },
  lines: {
    name: "Text in the code",
    action: "findInCode",
    ask: "Text in the code",
    nothing: "No file has that text.",
    one: "line",
  },
} as const satisfies Record<string, KindWords>;
export type SearchKind = keyof typeof searchKinds;

interface KindWords {
  readonly name: string;
  /** What leads to it by keys. */
  readonly action?: ActionId;
  readonly ask: string;
  readonly nothing: string;
  /** The word for one of what is found. */
  readonly one?: string;
}

/** What is in the code, which is there only where a codebase is open. */
export const isOfCode = (kind: SearchKind) =>
  kind === "files" || kind === "lines";

/** The kinds that there are, all of them or the ones without code. */
export const kindsWith = (hasCode: boolean) =>
  (Object.keys(searchKinds) as SearchKind[]).filter(
    (kind) => hasCode || !isOfCode(kind),
  );
