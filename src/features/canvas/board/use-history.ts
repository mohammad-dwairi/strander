import { useState } from "react";
import type { Canvas } from "../../../ipc/types/canvas";

const MOST = 200;

interface Steps {
  readonly past: readonly Canvas[];
  readonly future: readonly Canvas[];
  /** What the last step led to. Any other canvas came from elsewhere, and these steps say nothing about it. */
  readonly last?: Canvas;
  /** What the last step was part of, such as the typing in one card. */
  readonly part?: string;
}

const isSame = (one: Canvas | undefined, other: Canvas) =>
  one?.nodes === other.nodes &&
  one.edges === other.edges &&
  one.background === other.background;

const NONE: Steps = { past: [], future: [] };

/** Changes of a canvas that can be undone, for as long as it is on screen. */
export function useHistory(now: Canvas, onChange: (canvas: Canvas) => void) {
  const [steps, setSteps] = useState(NONE);
  const { past, future, part } = isSame(steps.last, now) ? steps : NONE;
  const go = (steps: Steps & { readonly last: Canvas }) => {
    setSteps(steps);
    onChange(steps.last);
  };
  return {
    /** Makes a step. Steps after each other that are part of the same thing are undone together. */
    commit(next: Canvas, partOf?: string) {
      if (isSame(next, now)) return;
      const goesOn = partOf !== undefined && partOf === part;
      go({
        past: goesOn ? past : [...past, now].slice(-MOST),
        future: [],
        last: next,
        part: partOf,
      });
    },
    undo:
      past.length > 0
        ? () =>
            go({
              past: past.slice(0, -1),
              future: [now, ...future],
              last: past.at(-1)!,
            })
        : undefined,
    redo:
      future.length > 0
        ? () =>
            go({
              past: [...past, now],
              future: future.slice(1),
              last: future[0],
            })
        : undefined,
  };
}
