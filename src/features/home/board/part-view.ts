import type { ReactNode } from 'react'

import type { PartId, PartSize } from '@records/workspace'

/** What a part of the page shows. */
export interface PartView {
  /** Draws it in a size. Without this it has nothing to show, and is there only while the page is arranged. */
  readonly draw?: (size: PartSize) => ReactNode
  /** What stands at the end of its title, such as a "+". */
  readonly action?: (size: PartSize) => ReactNode
  /** What it is called for assistive technology, where another part of the window has the same title. */
  readonly label?: string
}

export type PartViews = Readonly<Partial<Record<PartId, PartView>>>
