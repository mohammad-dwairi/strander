import type { FC } from 'react'

import { Nothing, OutlineBar } from '@components/nothing'
import styles from './trackers-panel.module.css'

/** The heights of the cards in each column of the outline. */
const board = [[16, 24, 16], [24, 16], [16]]

/** What stands in the panel of a project without a tracker. */
export const NoTrackers: FC<{ readonly onNew: () => void }> = ({ onNew }) => (
  <div className={styles.none}>
    <Nothing
      outline={
        <div className={styles.columns}>
          {board.map((cards, column) => (
            <div key={column} className={styles.cards}>
              {cards.map((height, card) => (
                <OutlineBar key={card} width="100%" height={height} />
              ))}
            </div>
          ))}
        </div>
      }
      title="No trackers yet"
      action={{ name: 'New tracker', onPress: onNew }}
    >
      A tracker has the work of this project on a board: what is to do, what is under way, and what is done.
    </Nothing>
  </div>
)
