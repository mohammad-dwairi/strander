/** What can be looked for, in the order of the tabs. */
export const searchKinds = {
  all: {
    name: "All",
    keys: "⇧⇧",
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
    keys: "⇧⌘O",
    key: "o",
    ask: "Name of a file",
    nothing: "No file has that name.",
    one: "file",
  },
  lines: {
    name: "Text in the code",
    keys: "⇧⌘F",
    key: "f",
    ask: "Text in the code",
    nothing: "No file has that text.",
    one: "line",
  },
} as const satisfies Record<string, KindWords>;
export type SearchKind = keyof typeof searchKinds;

interface KindWords {
  readonly name: string;
  /** The keys that lead to it. */
  readonly keys?: string;
  /** The one of them that is pressed with ⇧⌘. */
  readonly key?: string;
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
