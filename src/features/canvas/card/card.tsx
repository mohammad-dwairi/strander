import { memo } from 'react'

import type { CanvasNode } from '@ipc/types/canvas-node'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Side } from '@ipc/types/side'
import type { Writings } from '@records/item'
import styles from '../board/board.module.css'
import { CardContent } from './card-content'
import type { CardEditing } from './card-editing'
import { Handles } from './handles'
import { nameOf } from './name-of'

export interface CardProps {
  readonly node: CanvasNode
  /** Where it is among the others, from the bottom up. */
  readonly level: number
  /** The item that it shows, or nothing when that is gone. */
  readonly item?: ItemSummary
  readonly place: {
    readonly workspaceId: string
    readonly projectId: string | null
  }
  readonly writings: Writings
  readonly isSelected: boolean
  /** Whether an AI app at work has just added or changed it. */
  readonly isFresh: boolean
  /** Whether nothing else is selected, so that the wheel scrolls its text. */
  readonly isAlone: boolean
  /** Whether what it says is drawn, which only a card in sight and near enough needs. */
  readonly isDrawn: boolean
  /** The side that a line is dragged to. */
  readonly target?: Side
  readonly editing?: CardEditing
}

/** A card or a group on the board. The board hears every press on it, and tells it what to show. */
export const Card = memo(
  ({ node, level, item, place, writings, isSelected, isFresh, isAlone, isDrawn, target, editing }: CardProps) => {
    const { id, type, x, y, width, height, colour } = node
    const isGrowing = editing !== undefined && (type === 'text' || type === 'page')
    return (
      <div
        role="group"
        aria-label={nameOf(node, item)}
        tabIndex={0}
        data-part={id}
        data-type={type}
        data-colour={colour ?? undefined}
        data-selected={isSelected || undefined}
        data-agent={isFresh || undefined}
        data-editing={editing !== undefined || undefined}
        className={styles.node}
        style={{
          left: x,
          top: y,
          width,
          [isGrowing ? 'minHeight' : 'height']: height,
          zIndex: editing ? 1000 : level
        }}
      >
        <CardContent
          node={node}
          item={item}
          place={place}
          writings={writings}
          isAlone={isAlone}
          isDrawn={isDrawn}
          editing={editing}
        />
        {!editing && <Handles target={target} />}
      </div>
    )
  }
)
