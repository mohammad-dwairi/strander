import type { FC } from 'react'

import { Button } from '@components/controls'
import { Outline, OutlineBar } from '@components/nothing'
import styles from './first-item.module.css'

export interface FirstItemProps {
  /** What the outline is of: a card of a board, or the rows of a list. */
  readonly of: 'card' | 'rows'
  /** What the place is for. */
  readonly words: string
  readonly onAdd: () => void
}

const card = (
  <>
    <OutlineBar width="40%" />
    <OutlineBar width="90%" height={8} />
    <OutlineBar width="64%" height={8} />
  </>
)

const rows = ['52%', '38%', '60%'].map((width) => (
  <span key={width} className={styles.row}>
    <OutlineBar width="12px" height={12} />
    <OutlineBar width={width} />
  </span>
))

/** What stands in a tracker without an item, where its first one goes. */
export const FirstItem: FC<FirstItemProps> = ({ of, words, onAdd }) => (
  <div className={styles.first} data-of={of}>
    <Outline>{of === 'card' ? card : rows}</Outline>
    <div className={styles.about}>
      <p>{words}</p>
      <Button kind="primary" onPress={onAdd}>
        Add an item
      </Button>
    </div>
  </div>
)
