import type { FC, KeyboardEvent } from 'react'
import { Button } from 'react-aria-components'

import { Dialog } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import styles from './open-workspace.module.css'

export interface OpenWorkspaceProps {
  readonly workspace: Workspace
  /** Opens it in this window, in the place of Home. */
  readonly onHere: () => void
  readonly onNewWindow: () => void
  readonly onClose: () => void
}

/** Asks in which window a workspace opens. Return takes this one, and with ⌘ it takes a new one. */
export const OpenWorkspace: FC<OpenWorkspaceProps> = ({ workspace, onHere, onNewWindow, onClose }) => {
  const onKeyDownCapture = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      event.stopPropagation()
      onNewWindow()
    }
  }
  return (
    <Dialog title={`Open ${workspace.name}`} isWide onClose={onClose}>
      <div className={styles.choices} onKeyDownCapture={onKeyDownCapture}>
        <Button autoFocus className={styles.choice} onPress={onHere}>
          <span aria-hidden className={styles.picture}>
            <i data-is="only" />
          </span>
          <span className={styles.name}>
            In this window <kbd>↩</kbd>
          </span>
          <span className={styles.about}>Home brings you back here.</span>
        </Button>
        <Button className={styles.choice} onPress={onNewWindow}>
          <span aria-hidden className={styles.picture}>
            <i data-is="behind" />
            <i data-is="before" />
          </span>
          <span className={styles.name}>
            In a new window <kbd>⌘↩</kbd>
          </span>
          <span className={styles.about}>Home stays open behind it.</span>
        </Button>
      </div>
    </Dialog>
  )
}
