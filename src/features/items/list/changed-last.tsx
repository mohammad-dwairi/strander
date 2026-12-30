import type { FC, ReactNode } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { Banner, Button } from '@components/controls'
import { Part } from '@components/lists'
import { EmptyRow } from '@components/nothing'
import type { CommandError } from '@ipc/types/command-error'
import type { RecentItem } from '@ipc/types/recent-item'
import { KindIcon } from '@records/item'
import { errorWords, momentWords, nearMoment } from '@records/words'
import styles from './changed-last.module.css'

/** The most of them on a home page. */
const MOST = 5

export interface ChangedLastProps {
  /** The last one first. Nothing until they are read. */
  readonly items?: readonly RecentItem[]
  /** How many there are in all. */
  readonly count: number
  readonly error: CommandError | null
  readonly now: Date
  readonly onOpen: (id: string) => void
  /** The menu of what can be created, at the button that it is given. */
  readonly newItem: (at: 'sign' | 'button') => ReactNode
  /** Goes to the page with all of them. */
  readonly onShowAll: () => void
  readonly onRetry: () => void
}

/** "18:40", "yesterday" or "23 December" */
const whenWords = (moment: string, now: Date) => {
  const words = nearMoment(moment, now)
  return words === 'yesterday' ? words : momentWords(moment, now)
}

/** What was changed last in a project, on its home page, with who did it. */
export const ChangedLast: FC<ChangedLastProps> = ({
  items,
  count,
  error,
  now,
  onOpen,
  newItem,
  onShowAll,
  onRetry
}) => {
  if (error) {
    return <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
  }
  if (!items) {
    return null
  }
  return (
    <Part
      title="Changed last"
      actions={
        <>
          {count > MOST && <Button kind="quiet" onPress={onShowAll}>{`All ${count} items`}</Button>}
          {newItem('sign')}
        </>
      }
    >
      {items.length === 0 ? (
        <EmptyRow says="Documents and canvases are here.">{newItem('button')}</EmptyRow>
      ) : (
        <ul aria-label="Changed last" className={styles.list}>
          {items.slice(0, MOST).map(({ app, item: { id, kind, title, updatedAt } }) => (
            <li key={id}>
              <RowButton className={styles.row} onPress={() => onOpen(id)}>
                <KindIcon kind={kind} />
                <span className={styles.title}>{title}</span>
                <span className={styles.when}>{`${app ?? 'You'}, ${whenWords(updatedAt, now)}`}</span>
              </RowButton>
            </li>
          ))}
        </ul>
      )}
    </Part>
  )
}
