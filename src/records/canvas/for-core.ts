/**
 * What the core runs of the page, in an engine that knows the language and nothing else: see `crates/board`. `pnpm board`
 * writes it there with all that it needs.
 */

import { DiagramError } from "../../components/diagram-text";
import type { Canvas } from "../../ipc/types/canvas";
import type { CanvasChanges } from "../../ipc/types/canvas-changes";
import { changed, ChangeError } from "./changes";

interface Core {
  /** The core gives every id. */
  readonly newId: () => string;
  changeCanvas: (canvas: string, changes: string) => string;
  structuredClone: (value: unknown) => unknown;
}

const core = globalThis as unknown as Core;

/** The layout copies its own plain values with it, and the engine has none. */
const copy = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(copy)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value).map(([name, value]) => [name, copy(value)]),
        )
      : value;

core.structuredClone = copy;

core.changeCanvas = (canvas, changes) => {
  try {
    const next = changed(
      JSON.parse(canvas) as Canvas,
      JSON.parse(changes) as CanvasChanges,
      core.newId,
    );
    return JSON.stringify({ canvas: next });
  } catch (error) {
    if (error instanceof ChangeError || error instanceof DiagramError)
      return JSON.stringify({ refused: error.message });
    throw error;
  }
};
