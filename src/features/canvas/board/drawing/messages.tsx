import type { FC } from 'react'

import { tipOf } from '../../controls'
import styles from '../board.module.css'
import { useBoardModel } from '../state/board-model'
import { still } from '../state/live'

/** What the board says to the person: how to begin, what the tool does, and that it is full. */
export const Messages: FC = () => {
  const { nodes, live, menu, tool, isFull } = useBoardModel().state
  return (
    <>
      {nodes.length === 0 && !live.frame && (
        <p className={styles.hint}>Double-click anywhere to write a card, or choose a tool below.</p>
      )}
      <p role="status" className={styles.tip}>
        {live === still && !menu ? tipOf(tool) : undefined}
      </p>
      {isFull && (
        <p role="status" className={styles.full}>
          There is no more room on this canvas. It holds 500 cards, 1,000 lines and 200,000 characters.
        </p>
      )}
    </>
  )
}
