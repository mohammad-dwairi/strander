import type { Root } from 'mdast'

import type { EditorProps } from '../editor'

export interface SurfaceProps extends EditorProps {
  /** What the text says. Another one is put into what is there, and the cursor stays where it was. */
  readonly syntax: Root
  /** Counts the texts that came from elsewhere, because the same one can come again. */
  readonly turn: number
  /** Whether another text is about to come, over which nothing is written meanwhile. */
  readonly isAwaiting: boolean
  /** Asks for a new surface, for a text that cannot be put into this one. */
  readonly onAnew: () => void
}
