import type { FC } from 'react'

import { Button, Icon } from '@components/controls'
import type { TourCode } from '@ipc/types/tour-code'
import styles from './code-card.module.css'
import { noteOf } from './note-of'
import { StillRight, type StillRightProps } from './still-right'
import type { FoundStop } from './use-stops'

export interface CodeNoteProps {
  readonly code: TourCode
  readonly found: FoundStop
  /** Whether the lines that were there before are shown. */
  readonly hasOld: boolean
  readonly onSwitchOld: () => void
  /** Nothing for the code of another file, which the step is not about. */
  readonly onStillRight?: StillRightProps['onStillRight']
}

/** What a reader has to know of code that is not what the step was written about, and what they can do about it. */
export const CodeNote: FC<CodeNoteProps> = ({ code, found, hasOld, onSwitchOld, onStillRight }) => {
  const note = noteOf(code, found)
  if (!note) {
    return null
  }
  const now = found.state === 'there' ? found.found?.now : undefined
  return (
    <div role="status" className={styles.note}>
      <Icon name="warning" />
      <span>{note}</span>
      {found.state === 'there' && now && (
        <>
          {found.found?.isChanged && (
            <Button onPress={onSwitchOld}>{hasOld ? 'Hide the change' : 'See the change'}</Button>
          )}
          {onStillRight && (
            <StillRight codebase={found.codebase} path={found.path} now={now} onStillRight={onStillRight} />
          )}
        </>
      )}
    </div>
  )
}
