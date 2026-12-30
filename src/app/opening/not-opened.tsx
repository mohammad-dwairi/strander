import type { FC } from 'react'

import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import { Standing } from './standing'

interface NotOpenedProps {
  readonly error: CommandError
  readonly onRetry: () => void
}

/** Why the workspaces could not be opened. That a newer Strander saved them is nobody's fault. */
export const NotOpened: FC<NotOpenedProps> = ({ error, onRetry }) => {
  if (error.code === 'records.newer-version') {
    return (
      <Standing isCalm title="Update Strander to open your workspaces" onRetry={onRetry}>
        A newer version of Strander saved them. They are as you left them.
      </Standing>
    )
  }
  return (
    <Standing title="Your workspaces could not be opened" onRetry={onRetry}>
      {error.code === 'records.damaged' ? (
        <>
          The file is damaged or missing, so Strander left it untouched. Restore the folder{' '}
          <strong>io.dwairi.strander</strong> from a backup, then try again.
        </>
      ) : (
        errorWords(error)
      )}
    </Standing>
  )
}
