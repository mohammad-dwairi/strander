import type { FC } from 'react'

import { Button, IconButton } from '@components/controls'
import type { StageProps } from './stage'
import styles from './stage.module.css'

interface StageHeadProps extends Pick<StageProps, 'isSaved' | 'onWrite' | 'onEnd'> {
  /** What the tour is called, where its slide does not say that itself. */
  readonly title?: string
  readonly isWritten: boolean
}

/** The line above a tour, with the ways between reading and writing it, and out of it. */
export const StageHead: FC<StageHeadProps> = ({ title, isWritten, isSaved, onWrite, onEnd }) => (
  <header data-tauri-drag-region={onEnd && ''} data-covers={onEnd && true} className={styles.head}>
    <span className={styles.name}>{title}</span>
    {/* In a tab, the bar below the window says it. */}
    {isWritten && onEnd && isSaved !== undefined && <span role="status">{isSaved ? 'Saved' : 'Saving'}</span>}
    {isWritten ? (
      <Button kind="primary" onPress={() => onWrite(false)}>
        Done
      </Button>
    ) : (
      <Button icon="pencil" onPress={() => onWrite(true)}>
        Edit
      </Button>
    )}
    {onEnd && (
      <IconButton icon="close" label="Close the tour" fixedKeys={isWritten ? undefined : 'Esc'} onPress={onEnd} />
    )}
  </header>
)
