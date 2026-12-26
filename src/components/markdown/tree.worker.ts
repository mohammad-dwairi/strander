import { readTree } from "./tree";

/** What the worker is asked to read, the parameters of `readTree`. */
export type Request = Parameters<typeof readTree>;

self.onmessage = ({ data }: MessageEvent<Request>) => {
  self.postMessage(readTree(...data));
};
