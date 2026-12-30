import type { Canvas } from '@ipc/types/canvas'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Writings } from '@records/item'

export interface BoardProps {
  /** The canvas itself, and where the items on it are too. */
  readonly place: {
    readonly workspaceId: string
    readonly projectId: string | null
    readonly id: string
  }
  readonly canvas: Canvas
  /** The nodes that an AI app at work has just added or changed. */
  readonly fresh: ReadonlyMap<string, string>
  readonly onChange: (canvas: Canvas) => void
  /** What a card can show: every document, canvas and page of the place. */
  readonly items: readonly ItemSummary[]
  readonly writings: Writings
  readonly onOpen: (itemId: string) => void
  /** Shows a page over the whole screen. */
  readonly onPresent: (pageId: string) => void
}
