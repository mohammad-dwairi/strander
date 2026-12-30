import type { FC } from 'react'

import { Banner, Button } from '@components/controls'
import type { Activity } from '@ipc/types/activity'
import { changedParts, didWords, titleOf, useChangedText, useUndoChange } from '@records/activity'
import { errorTitle, errorWords, sentenceMoment } from '@records/words'
import { useWorkspaceName } from '@records/workspace'
import styles from './change-page.module.css'
import { ChangedPart } from './changed-part'

export interface ChangePageProps {
  readonly workspaceId: string
  readonly activity: Activity
  readonly now: Date
  /** Opens what was changed. */
  readonly onOpen: () => void
}

/** What one change did to a text: each part that it changed, before and after it. */
export const ChangePage: FC<ChangePageProps> = ({ workspaceId, activity, now, onOpen }) => {
  const { id, app, at, place, undoneBy } = activity
  const change = { workspaceId, id }
  const { data, error, refetch } = useChangedText(change)
  const workspaceName = useWorkspaceName(workspaceId)
  const undoing = useUndoChange()
  const did = didWords(activity)
  const isUndone = undoneBy !== null
  const parts = data && changedParts(data.states)
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <div className={styles.words}>
          <h1 className={styles.title}>{titleOf(place, workspaceName)}</h1>
          <p className={styles.about}>
            {isUndone && 'Undone. '}
            {app ? <span className={styles.app}>{app}</span> : 'You'}
            {isUndone && ' had'} {did.charAt(0).toLowerCase() + did.slice(1)} {sentenceMoment(at, now)}
          </p>
        </div>
        <Button onPress={onOpen}>Open it</Button>
        <Button
          kind={isUndone ? 'secondary' : 'primary'}
          icon={isUndone ? 'redo' : 'undo'}
          isPending={undoing.isPending}
          onPress={() => undoing.mutate({ workspaceId, id: undoneBy ?? id })}
        >
          {isUndone ? 'Redo' : 'Undo'}
        </Button>
      </header>
      {undoing.error && <Banner title={errorTitle(undoing.error)}>{errorWords(undoing.error)}</Banner>}
      {error && <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>}
      {parts?.length === 0 && (
        <p className={styles.nothing}>No words were changed, only where things are or how they look.</p>
      )}
      {parts?.map((part) => (
        <ChangedPart key={part.name} part={part} />
      ))}
    </article>
  )
}
