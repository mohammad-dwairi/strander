import type { Root } from 'hast'
import type { Root as Syntax } from 'mdast'

import { createAside } from './aside'
import type { From } from './tree'
import type { Request } from './tree.worker'

const read = createAside<Request, unknown>(
  () =>
    new Worker(new URL('./tree.worker.ts', import.meta.url), {
      type: 'module'
    }),
  // Some ten times what people's text of that length takes, so that a slower Mac reads it too.
  ({ text }) => 1000 + text.length / 50
)

/** Reads a text beside the page, which goes on meanwhile. Nothing is the answer for a text that was not read. */
export const readTreeAside = (wanted: AbortSignal, text: string, prefix: string, from: From) =>
  read(wanted, { what: 'tree', text, prefix, from }) as Promise<Root | undefined>

/** The same for the editor. */
export const readSyntaxAside = (wanted: AbortSignal, text: string) =>
  read(wanted, { what: 'syntax', text }) as Promise<Syntax | undefined>
