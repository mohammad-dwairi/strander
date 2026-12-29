import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { IconButton, LargeIcon } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { WorkspaceMark } from '@records/workspace'
import styles from './title-bar.module.css'

export interface WorkspacePlaceProps {
  readonly workspace: Workspace
  /** Whether the window is for this workspace alone, so that it does not lead to Home. */
  readonly isAlone: boolean
  /** Whether the page of the workspace itself is on screen, and nothing that is in it. */
  readonly isOnPage: boolean
  /** Whether the name of a project follows. */
  readonly hasProject: boolean
  /** Whether a reminder waits at Home. */
  readonly isDue: boolean
  readonly onHome: () => void
  /** Goes to the page of the workspace. */
  readonly onPage: () => void
}

/** The way to Home, and the workspace that the window is in. On its own page it is a title, and leads nowhere. */
export const WorkspacePlace: FC<WorkspacePlaceProps> = ({
  workspace,
  isAlone,
  isOnPage,
  hasProject,
  isDue,
  onHome,
  onPage
}) => {
  const isHome = workspace.isPersonal
  if (isHome && isOnPage) {
    return (
      <span aria-current="page" className={styles.home}>
        <LargeIcon name="home" />
        {workspace.name}
      </span>
    )
  }
  return (
    <>
      {!isAlone && (
        <span className={styles.way} data-due={isDue || undefined}>
          <IconButton
            icon="home"
            isLarge
            label={isDue ? 'Home, a reminder is due' : 'Home'}
            keysOf="home"
            onPress={onHome}
          />
        </span>
      )}
      {!isHome && isOnPage && <span className={styles.title}>{workspace.name}</span>}
      {!isHome && !isOnPage && (
        <Button className={styles.switcher} aria-label={`${workspace.name}, go to its page`} onPress={onPage}>
          <WorkspaceMark workspace={workspace} size="medium" />
          <span className={styles.name}>{workspace.name}</span>
        </Button>
      )}
      {!isHome && hasProject && (
        <span aria-hidden className={styles.slash}>
          /
        </span>
      )}
    </>
  )
}
