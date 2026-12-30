import { type From, readSyntax, readTree } from './tree'

/** What the worker is asked to read: what is drawn, or what the editor takes. */
export type Request =
  | { readonly what: 'tree'; readonly text: string; readonly prefix: string; readonly from: From }
  | { readonly what: 'syntax'; readonly text: string }

self.onmessage = ({ data }: MessageEvent<Request>) => {
  self.postMessage(data.what === 'tree' ? readTree(data.text, data.prefix, data.from) : readSyntax(data.text))
}
