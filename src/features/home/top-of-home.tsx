import type { FC } from 'react'

import { Announcements } from '@features/announcements'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import { dayWords } from '@records/words'
import styles from './home.module.css'

interface TopOfHomeProps {
  readonly workspace: Workspace
  readonly now: Date
}

/** The day in Personal, and in any other workspace its name with what is announced there. */
export const TopOfHome: FC<TopOfHomeProps> = ({ workspace: { id: workspaceId, name, isPersonal }, now }) =>
  isPersonal ? (
    <h1 className={styles.title}>{dayWords(now)}</h1>
  ) : (
    <>
      <header className={styles.header}>
        <Mark name={name} size="large" />
        <h1 className={`selectable ${styles.title}`}>{name}</h1>
      </header>
      <div className={styles.announcements}>
        <Announcements workspaceId={workspaceId} projectId={null} now={now} />
      </div>
    </>
  )
