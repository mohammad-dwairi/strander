import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import type { Activity } from '@ipc/types/activity'
import { deletedByUndo, didWords, hasTexts, PlaceIcon } from '@records/activity'
import { momentWords } from '@records/words'
import styles from './activity-panel.module.css'
import { EntryActions } from './entry-actions'

interface EntryProps {
  readonly activity: Activity
  readonly title: string
  /** Where it is, in the activity of a whole workspace. */
  readonly where: readonly string[]
  /** Whether the page beside shows what it changed. */
  readonly isOpen: boolean
  /** Whether something is being undone, so that nothing else can be. */
  readonly isPending: boolean
  readonly onOpen: () => void
  readonly onShowChange: () => void
  /** Undoes it, or does it again. */
  readonly onTurn: () => void
  /** Why it could not be undone. */
  readonly children: ReactNode
}

/** What the person can do with what an app did. What they did themselves they undo where they did it. */
const waysOf = (activity: Activity) => {
  const { app, undoneBy, isKept, did } = activity
  const isUndone = undoneBy !== null
  return {
    canShow: app !== null && !isUndone && hasTexts(activity),
    canTurn: app !== null && !isKept && did.do !== 'take-back' && !(isUndone && deletedByUndo(activity))
  }
}

/** One thing that was done: in what, by whom and when, and for what an app did the way to look at it and to undo it. */
export const Entry: FC<EntryProps> = ({
  activity,
  title,
  where,
  isOpen,
  isPending,
  onOpen,
  onShowChange,
  onTurn,
  children
}) => {
  const { app, at, place, undoneBy } = activity
  const isUndone = undoneBy !== null
  const did = didWords(activity)
  const { canShow, canTurn } = waysOf(activity)
  return (
    <li className={styles.entry} data-actions={Number(canShow) + Number(canTurn)}>
      <Button
        className={styles.row}
        aria-current={isOpen || undefined}
        data-undone={isUndone || undefined}
        onPress={onOpen}
      >
        <PlaceIcon place={place} />
        <span className={styles.name}>{title}</span>
        <span className={styles.time}>{momentWords(at, new Date(at))}</span>
        <span className={styles.about}>
          {app && (
            <>
              <span className={styles.app}>{app}</span>
              {' · '}
            </>
          )}
          {isUndone && 'Undone. '}
          {[did, ...where].join(' · ')}
        </span>
      </Button>
      <EntryActions
        of={`${did}, ${title}`}
        isUndone={isUndone}
        isPending={isPending}
        onShowChange={canShow ? onShowChange : undefined}
        onTurn={canTurn ? onTurn : undefined}
      />
      {children}
    </li>
  )
}
