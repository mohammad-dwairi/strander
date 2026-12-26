import { createAside } from "./aside";
import type { Root } from "hast";
import type { Request } from "./tree.worker";

const read = createAside<Request, Root>(
  () =>
    new Worker(new URL("./tree.worker.ts", import.meta.url), {
      type: "module",
    }),
  // Some ten times what people's text of that length takes, so that a slower Mac reads it too.
  ([text]) => 1000 + text.length / 50,
);

/** Reads a text beside the page, which goes on meanwhile. Nothing is the answer for a text that was not read. */
export const readAside = (wanted: AbortSignal, ...request: Request) =>
  read(wanted, request);
