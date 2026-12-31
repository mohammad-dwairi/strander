import type { FC } from 'react'

import { WritingField } from '@components/controls'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import { longest, type Point } from '@records/canvas'
import styles from '../board/board.module.css'

export interface LineLabelProps {
  readonly edge: CanvasEdge
  readonly at: Point
  readonly isEditing: boolean
  readonly onChange: (label: string) => void
}

/** What a line says, on its middle. */
export const LineLabel: FC<LineLabelProps> = ({ edge, at, isEditing, onChange }) => {
  if (!edge.label && !isEditing) {
    return null
  }
  return (
    <div
      data-part={edge.id}
      data-line
      data-editing={isEditing || undefined}
      data-colour={edge.colour ?? undefined}
      className={styles.lineLabel}
      style={{ left: at.x, top: at.y }}
    >
      {isEditing ? (
        <WritingField
          label="Label"
          isLine
          value={edge.label}
          onChange={onChange}
          maxLength={longest.label}
          placeholder="Label"
          autoFocus
        />
      ) : (
        edge.label
      )}
    </div>
  )
}
