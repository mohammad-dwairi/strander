import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import { Markdown } from '@components/markdown'
import styles from './change-page.module.css'
import type { Piece } from './folds'

interface RowsProps {
  readonly title: string
  /** What is said of a row that the other state is without. */
  readonly word: 'Added' | 'Removed'
  readonly pieces: readonly Piece[]
  /** What several rows are called: "paragraphs". */
  readonly rowsName: string
  readonly onUnfold: (key: number) => void
}

export const Rows: FC<RowsProps> = ({ title, word, pieces, rowsName, onUnfold }) => (
  <section aria-label={title}>
    <h3 className={styles.state}>{title}</h3>
    {pieces.length === 0 ? (
      <p className={styles.nothing}>Nothing was written here.</p>
    ) : (
      <ol className={styles.rows}>
        {pieces.map((piece) =>
          piece.is === 'fold' ? (
            <li key={`fold ${piece.key}`}>
              <Button className={styles.fold} onPress={() => onUnfold(piece.key)}>
                <Icon name="expand" />
                {piece.count} {rowsName} stayed the same
              </Button>
            </li>
          ) : (
            <li
              key={piece.at}
              className={styles.row}
              data-change={piece.row.isChanged ? word.toLowerCase() : undefined}
            >
              <div className={`selectable ${styles.text}`}>
                <Markdown text={piece.row.text} level={3} />
              </div>
              {piece.row.isChanged && <span className={styles.word}>{word}</span>}
            </li>
          )
        )}
      </ol>
    )}
  </section>
)
