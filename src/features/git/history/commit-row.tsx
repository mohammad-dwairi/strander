import type { FC } from 'react'
import { ListBoxItem } from 'react-aria-components'

import { Hint, Icon } from '@components/controls'
import { treeStyles } from '@components/lists'
import type { Commit } from '@ipc/types/commit'
import { momentWords } from '@records/words'
import type { GraphRow } from './graph'
import { GraphCell } from './graph-cell'
import styles from './history-panel.module.css'

/** How many names of a commit a row has room for. */
const MOST_LABELS = 3

interface CommitRowProps {
  readonly commit: Commit
  readonly graph?: GraphRow
  readonly current?: string | null
  readonly now: Date
}

export const CommitRow: FC<CommitRowProps> = ({
  commit: { id, subject, labels, author, authoredAt },
  graph,
  current,
  now
}) => {
  const more = labels.length - MOST_LABELS
  return (
    <ListBoxItem id={id} textValue={subject} className={`${treeStyles.row} ${styles.commit}`}>
      {graph && <GraphCell row={graph} />}
      <span className={styles.subject}>{subject}</span>
      <span className={styles.labels}>
        {labels.slice(0, MOST_LABELS).map(({ kind, name }) => (
          <span
            key={`${kind} ${name}`}
            className={styles.name}
            data-kind={kind}
            data-current={(kind === 'branch' && name === current) || undefined}
          >
            <Icon name={kind === 'tag' ? 'bookmark' : 'branch'} />
            <Hint text={name}>{name}</Hint>
          </span>
        ))}
        {more > 0 && <span className={styles.more}>+{more}</span>}
      </span>
      <span className={styles.author}>{author}</span>
      <span className={styles.time}>{authoredAt && momentWords(authoredAt, now)}</span>
    </ListBoxItem>
  )
}
