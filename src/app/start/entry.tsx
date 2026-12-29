import type { FC } from 'react'

import { Failure, shellStyles as styles } from '@app/shell'
import { StatusBar } from '@app/status-bar'
import { TitleBar } from '@app/title-bar'
import { useNow } from '@app/watching'
import type { CommandError } from '@ipc/types/command-error'
import type { CodeFiles } from '@records/codebase'
import type { Writings } from '@records/item'
import type { TicketWritings } from '@records/tracker'

export interface EntryProps {
  /** Why the workspaces cannot be read. */
  readonly error: CommandError | null
  readonly writings: Writings
  readonly codeFiles: CodeFiles
  readonly ticketWritings: TicketWritings
  readonly onRetry: () => void
}

/** The window until the workspaces are read, or for as long as they cannot be. There is always one: Personal. */
export const Entry: FC<EntryProps> = ({ error, onRetry, ...typed }) => {
  const now = useNow()
  return (
    <div className={styles.window}>
      <TitleBar />
      <div className={styles.middle} data-alone>
        <main className={styles.panel}>
          <div className={styles.content}>
            <Failure error={error} onRetry={onRetry} />
          </div>
        </main>
      </div>
      <StatusBar {...typed} now={now} />
    </div>
  )
}
