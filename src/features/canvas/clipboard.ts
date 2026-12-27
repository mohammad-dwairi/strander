import type { Canvas } from "../../ipc/types/Canvas";

interface Copied {
  /** What the clipboard has of it, for any other place. */
  readonly words: string;
  readonly some: Canvas;
}

let last: Copied | undefined;

/**
 * Remembers what was copied or cut of a canvas. The clipboard gets its words alone, and who pastes these on a canvas
 * gets the cards back.
 */
export const rememberCopied = (copied: Copied) => {
  last = copied;
};

export const lastCopied = () => last;
