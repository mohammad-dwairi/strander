import type { FC } from 'react'

import styles from './tab-order.module.css'
import type { Drag } from './use-tab-drag'

export interface DragPreviewProps {
  readonly drag: Drag
  /** The name of the tab, or nothing once it is gone. */
  readonly name?: string
}

/** The room that a name takes at the right of the pointer. */
const WIDTH = 260

/** The name of the tab that is dragged, and where it goes when it is let go. */
export const DragPreview: FC<DragPreviewProps> = ({ drag, name }) => {
  const { x, y, drop } = drag
  return (
    <>
      {drop?.line && <span aria-hidden className={styles.line} style={drop.line} />}
      {drop?.area && <span aria-hidden className={styles.area} style={drop.area} />}
      {name !== undefined && (
        <span
          aria-hidden
          className={styles.preview}
          // At the left of the pointer when the window ends at its right.
          data-left={x > window.innerWidth - WIDTH || undefined}
          style={{ left: x, top: y }}
        >
          {name}
        </span>
      )}
    </>
  )
}
