import type { FC } from 'react'

import { shellStyles as styles } from '@app/shell'
import { statusBarStyles } from '@app/status-bar'
import { TitleBar } from '@app/title-bar'
import type { CommandError } from '@ipc/types/command-error'
import { DrawnLogo } from './drawn-logo'
import { NotOpened } from './not-opened'
import opening from './opening.module.css'

export interface EntryProps {
  /** Why the workspaces cannot be read. */
  readonly error: CommandError | null
  readonly onRetry: () => void
}

/** The window until the workspaces are read, or for as long as they cannot be. There is always one: Personal. */
export const Entry: FC<EntryProps> = ({ error, onRetry }) => (
  <div className={styles.window}>
    <TitleBar />
    <div className={styles.middle} data-alone>
      <main className={styles.panel}>
        {error ? (
          <NotOpened error={error} onRetry={onRetry} />
        ) : (
          <div className={opening.opening}>
            <DrawnLogo size={64} />
          </div>
        )}
      </main>
    </div>
    {/* Nothing is written yet, so it only keeps its place. */}
    <footer className={statusBarStyles.bar} />
  </div>
)
