import { type FC, useState } from 'react'

import { Banner, Icon, MenuItem, MoreMenu } from '@components/controls'
import type { AnnouncementsOfPlace } from '@ipc/types/announcements-of-place'
import { useAnnouncements } from '@records/announcement'
import { errorWords, exactMoment, momentWords, nearMoment } from '@records/words'
import styles from './announcements.module.css'
import { DeleteAnnouncement } from './delete-announcement'
import { EditAnnouncement } from './edit-announcement'

/** "today at 16:40", "yesterday at 09:20" or "12 January" */
const sinceWords = (moment: string, now: Date) => {
  const words = nearMoment(moment, now)
  return words === 'yesterday' ? `${words} at ${momentWords(moment, new Date(moment))}` : words
}

export interface AnnouncementsProps extends AnnouncementsOfPlace {
  readonly now: Date
}

/**
 * What everybody should see first, at the top of a home page: that of a project, or Home without
 * one. Nothing is drawn where there is none.
 */
export const Announcements: FC<AnnouncementsProps> = ({ workspaceId, projectId, now }) => {
  const place = { workspaceId, projectId }
  const { data: announcements = [], error, refetch } = useAnnouncements(place)
  const [task, setTask] = useState<{ do: 'edit' | 'delete'; id: string }>()
  const chosen = announcements.find(({ id }) => id === task?.id)
  const close = () => setTask(undefined)
  if (error) {
    return <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
  }
  if (announcements.length === 0) {
    return null
  }
  return (
    <section aria-label="Announcements" className={styles.section}>
      <ul className={styles.notes}>
        {announcements.map((announcement) => {
          const { id, details, authorApp, createdAt, updatedAt } = announcement
          return (
            <li key={id} className={styles.note}>
              <span className={styles.sign}>
                <Icon name="announcement" />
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
      {task?.do === 'edit' && chosen && <EditAnnouncement place={place} announcement={chosen} onClose={close} />}
      {task?.do === 'delete' && chosen && <DeleteAnnouncement place={place} announcement={chosen} onClose={close} />}
    </section>
  )
}
