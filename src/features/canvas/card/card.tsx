import { memo } from 'react'

import type { CanvasNode } from '@ipc/types/canvas-node'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Side } from '@ipc/types/side'
import { KindIcon, type Writings } from '@records/item'
import styles from '../board/board.module.css'
import type { CardEditing } from './card-editing'
import { GroupLabel } from './group-label'
import { Handles } from './handles'
import { ItemContent } from './item-content'
import { ItemWriting } from './item-writing'
import { nameOf } from './name-of'
import { ShapeContent } from './shape-content'
import { TextContent } from './text-content'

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
        {type === 'item' && (
          <div className={styles.name}>
            {item && <KindIcon kind={item.kind} />}
            <span>{item?.title}</span>
          </div>
        )}
        {type === 'group' && (node.label || editing) && <GroupLabel label={node.label} editing={editing} />}
        {type === 'shape' && <ShapeContent node={node} isDrawn={isDrawn} editing={editing} />}
        {type === 'page' && (
          <div className={styles.content} data-paper={node.paper} data-scrolls={(isAlone && !isGrowing) || undefined}>
            {isDrawn && <TextContent text={node.text} isSheet editing={editing} />}
          </div>
        )}
        {(type === 'text' || type === 'item') && isDrawn && (
          <div className={styles.content} data-scrolls={(isAlone && !isGrowing) || undefined}>
            {type === 'text' && <TextContent text={node.text} editing={editing} />}
            {type === 'item' &&
              (!item ? (
                <p className={styles.gone}>What this card showed was deleted.</p>
              ) : editing ? (
                <ItemWriting place={{ ...place, id: item.id }} writings={writings} />
              ) : (
                <ItemContent place={{ ...place, id: item.id }} writings={writings} />
              ))}
          </div>
        )}
        {!editing && <Handles target={target} />}
      </div>
    )
  }
)
