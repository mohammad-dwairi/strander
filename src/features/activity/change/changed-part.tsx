import { type FC, useState } from 'react'

import type { ChangedPart as Part } from '@records/activity'
import styles from './change-page.module.css'
import { foldedSides } from './folds'
import { Rows } from './rows'

/** How much of a part is new and how much is gone: "3 added, 1 removed". */
const countWords = ({ before, after }: Part) =>
  [
    { count: after.filter(({ isChanged }) => isChanged).length, word: 'added' },
    { count: before.filter(({ isChanged }) => isChanged).length, word: 'removed' }
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, word }) => `${count} ${word}`)
    .join(', ')

interface ChangedPartProps {
  readonly part: Part
}

/** One part of a text before and after a change. What stayed the same is folded on both sides at once. */
export const ChangedPart: FC<ChangedPartProps> = ({ part }) => {
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set())
  const sides = foldedSides(part.before, part.after, opened)
  const open = (key: number) => setOpened(new Set([...opened, key]))
  return (
    <section>
      <div className={styles.head}>
        <h2 className={styles.name}>{part.name}</h2>
        <span className={styles.count}>{countWords(part)}</span>
      </div>
      <div className={styles.states}>
        <Rows title="Before" word="Removed" pieces={sides.before} rowsName={part.rowsName} onUnfold={open} />
        <Rows title="After" word="Added" pieces={sides.after} rowsName={part.rowsName} onUnfold={open} />
      </div>
    </section>
  )
}
