import type { FC } from 'react'

import { tipOf } from '../../controls'
import styles from '../board.module.css'
import { type Refused, still, useBoardModel } from '../state'

const refusals: Readonly<Record<Refused, string>> = {
  full: 'There is no more room on this canvas. It holds 500 cards, 1,000 lines, and 200,000 characters.',
  long: 'This text is too long for a card, which holds 10,000 characters. A sheet holds 50,000.'
}

/** What the board says to the person: how to begin, what the tool does, and why it refused something. */
export const Messages: FC = () => {
  const { nodes, live, menu, tool, refused } = useBoardModel().state
  return (
    <>
      {nodes.length === 0 && !live.frame && (
        <p className={styles.hint}>Double-click anywhere to write a card, or choose a tool below.</p>
      )}
      <p role="status" className={styles.tip}>
        {live === still && !menu ? tipOf(tool) : undefined}
      </p>
      {refused && (
        <p role="status" className={styles.full}>
          {refusals[refused]}
        </p>
      )}
    </>
  )
}
