import type { FC } from 'react'

import { Markdown } from '@components/markdown'
import type { Row } from '@records/activity'
import styles from './change-page.module.css'

interface RowsProps {
  readonly title: string
  /** What is said of a row that the other state is without. */
  readonly word: 'Added' | 'Removed'
  readonly rows: readonly Row[]
  readonly isNumbered: boolean
}

export const Rows: FC<RowsProps> = ({ title, word, rows, isNumbered }) => (
  <section aria-label={title}>
    <h3 className={styles.state}>{title}</h3>
    {rows.length === 0 ? (
      <p className={styles.nothing}>Nothing was written here.</p>
    ) : (
      <ol className={styles.rows}>
        {rows.map(({ text, isChanged }, at) => (
          <li key={at} className={styles.row} data-change={isChanged ? word.toLowerCase() : undefined}>
            {isNumbered && (
              <span aria-hidden className={styles.number}>
                {at + 1}
              </span>
            )}
            <div className={`selectable ${styles.text}`}>
              <Markdown text={text} level={3} />
            </div>
            {isChanged && <span className={styles.word}>{word}</span>}
          </li>
        ))}
      </ol>
    )}
  </section>
)
