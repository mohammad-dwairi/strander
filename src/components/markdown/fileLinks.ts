import { createContext } from "react";

const START = "strander://code/";

/**
 * What a link to a file of the code leads to: the name of the folder of a codebase, and the way in it, such as
 * `shop/src/Price.java`. Nothing for every other address, and for a name with signs that nobody sees. What follows "?" or
 * "#" says something else than the file, and is left for later.
 */
export function fileOf(href = ""): string | undefined {
  if (!href.startsWith(START)) return undefined;
  try {
    const [way] = href.split(/[?#]/);
    const steps = way
      .slice(START.length)
      .split("/")
      .map((step) => decodeURIComponent(step));
    const isWay = steps.every(
      (step) => !["", ".", ".."].includes(step) && !/[/\p{C}]/u.test(step),
    );
    return isWay && steps.length > 1 ? steps.join("/") : undefined;
  } catch {
    return undefined;
  }
}

/** The address of a link to a file. It is an ordinary link of Markdown, so another program shows it as one. */
export const fileAddress = (file: string) =>
  START + file.split("/").map(encodeURIComponent).join("/");

export const nameOfFile = (file: string) =>
  file.slice(file.lastIndexOf("/") + 1);

/** `unlinked` when no codebase of that name is linked to the project. */
export type FileState = "there" | "gone" | "unlinked";

/** What stands after the words of a link to a file: the way to it when they do not say it, and that it is gone. */
export function noteOf(file: string, words: string, state?: FileState) {
  const slash = file.indexOf("/");
  const says = [file, file.slice(slash + 1), nameOfFile(file)].includes(words);
  const notes = [
    ...(says ? [] : [file]),
    ...(state === "gone" ? ["the file is gone"] : []),
    ...(state === "unlinked"
      ? [`${file.slice(0, slash)} is not linked to this project`]
      : []),
  ];
  return notes.length > 0 ? ` (${notes.join(", ")})` : "";
}

/** What the links to files in a text can do where it is shown. */
export interface FileLinks {
  /** What is known of the files that were asked about. */
  readonly states: ReadonlyMap<string, FileState>;
  /** Has these looked for from now on. */
  readonly ask: (files: readonly string[]) => void;
  /** Shows a file in Strander. */
  readonly open: (file: string) => void;
  /** Lets the person choose a file, or gives nothing. Without a codebase there is none to choose. */
  readonly choose?: () => Promise<string | undefined>;
}

/** Without it, as in a text that somebody else wrote, a link to a file leads nowhere. */
export const FileLinksContext = createContext<FileLinks | undefined>(undefined);
