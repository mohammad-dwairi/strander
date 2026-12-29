import type { FC } from 'react'
import { Button } from 'react-aria-components'

import type { Workspace } from '@ipc/types/workspace'
import styles from './home.module.css'

interface StartHereProps {
  readonly workspace: Workspace
  readonly onCreateProject: () => void
}

/** What is said where there is nothing yet. */
export const StartHere: FC<StartHereProps> = ({ workspace: { name, isPersonal }, onCreateProject }) => (
  <p className={styles.start}>
    {isPersonal
      ? 'This is Personal, your own workspace. What you need to do today and what you worked on last will be here.'
      : `Nothing is in ${name} yet. What you worked on last will be here.`}{' '}
    <Button className={styles.link} onPress={onCreateProject}>
      Create your first project
    </Button>
  </p>
)
