import { type FC, useState } from 'react'

import { Banner, Icon, MenuItem, MoreMenu } from '@components/controls'
import type { PinnedNotesOfPlace } from '@ipc/types/pinned-notes-of-place'
import { usePinnedNotes } from '@records/pinned-note'
import { errorWords, exactMoment, momentWords, nearMoment } from '@records/words'
import { DeletePinnedNote } from './delete-pinned-note'
import { EditPinnedNote } from './edit-pinned-note'
import styles from './pinned-notes.module.css'

/** "today at 16:40", "yesterday at 09:20" or "12 January" */
const sinceWords = (moment: string, now: Date) => {
  const words = nearMoment(moment, now)
  return words === 'yesterday' ? `${words} at ${momentWords(moment, new Date(moment))}` : words
}

export interface PinnedNotesProps extends PinnedNotesOfPlace {
  readonly now: Date
}

/**
 * What the person wants to see first, at the top of a home page: that of a project, or of the workspace without one.
 * Nothing is drawn where there is none.
 */
export const PinnedNotes: FC<PinnedNotesProps> = ({ workspaceId, projectId, now }) => {
  const place = { workspaceId, projectId }
  const { data: notes = [], error, refetch } = usePinnedNotes(place)
  const [task, setTask] = useState<{ do: 'edit' | 'delete'; id: string }>()
  const chosen = notes.find(({ id }) => id === task?.id)
  const close = () => setTask(undefined)
  if (error) {
    return <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
  }
  if (notes.length === 0) {
    return null
  }
  return (
    <section aria-label="Pinned notes" className={styles.section}>
      <ul className={styles.notes}>
        {notes.map((note) => {
          const { id, details, authorApp, createdAt, updatedAt } = note
          return (
            <li key={id} className={styles.note}>
              <span className={styles.sign}>
                <Icon name="note" />
              </span>
              <div className={styles.words}>
                <div className={styles.head}>
                  <h2 className={`selectable ${styles.title}`}>{details.title}</h2>
                  <MoreMenu>
                    <MenuItem icon={<Icon name="pencil" />} name="Edit…" onAction={() => setTask({ do: 'edit', id })} />
                    <MenuItem
                      isDanger
                      icon={<Icon name="trash" />}
                      name="Delete…"
                      onAction={() => setTask({ do: 'delete', id })}
                    />
                  </MoreMenu>
                </div>
                {details.text && <p className={`selectable ${styles.text}`}>{details.text}</p>}
                <p className={styles.by}>
                  {authorApp ?? 'You'},{' '}
                  <time dateTime={createdAt} title={exactMoment(createdAt)}>
                    {sinceWords(createdAt, now)}
                  </time>
                  {updatedAt !== createdAt && ', edited'}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
      {task?.do === 'edit' && chosen && <EditPinnedNote place={place} note={chosen} onClose={close} />}
      {task?.do === 'delete' && chosen && <DeletePinnedNote place={place} note={chosen} onClose={close} />}
    </section>
  )
}
