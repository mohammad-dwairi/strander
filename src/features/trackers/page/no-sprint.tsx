import type { FC } from 'react'

import { Button } from '@components/controls'
import styles from './tracker-page.module.css'

interface NoSprintProps {
  readonly onOpenBacklog: () => void
}

/** What stands in place of the board while no sprint runs. */
export const NoSprint: FC<NoSprintProps> = ({ onOpenBacklog }) => (
  <div className={styles.noSprint}>
    <h2>No sprint is running</h2>
    <p>Plan one in the backlog and start it. Its items then stand here.</p>
    <Button kind="primary" onPress={onOpenBacklog}>
      Open the backlog
    </Button>
  </div>
)
