import type { FC } from 'react'

import type { Side } from '@ipc/types/side'
import { sides } from '@records/canvas'
import styles from '../board/board.module.css'
import { handles } from './handle-of'

export interface HandlesProps {
  /** The side that a line is dragged to. */
  readonly target?: Side
}

/** What a node is made larger by, and the dots where its lines begin. */
export const Handles: FC<HandlesProps> = ({ target }) => (
  <>
    {handles.map(({ name }) => (
      <span key={name} data-handle={name} className={styles.handle} />
    ))}
    {sides.map((side) => (
      <span key={side} data-dot={side} data-target={side === target || undefined} className={styles.dot} />
    ))}
  </>
)
