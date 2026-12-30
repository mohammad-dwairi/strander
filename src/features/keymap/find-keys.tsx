import type { FC } from 'react'
import { Input, SearchField } from 'react-aria-components'

import { Button, Icon } from '@components/controls'
import styles from './keymap-dialog.module.css'
import { addId, FIND } from './row'

export interface FindKeysProps {
  readonly sought: string
  /** Whether the next keys are what to look for. */
  readonly isRecording: boolean
  readonly onSought: (sought: string) => void
  readonly onRecord: () => void
}

/** Finds an action by its name or by its keys, which are written or pressed. */
export const FindKeys: FC<FindKeysProps> = ({ sought, isRecording, onSought, onRecord }) => (
  <div className={styles.top}>
    <SearchField
      aria-label="Find by name or keys"
      autoFocus
      value={sought}
      onChange={onSought}
      className={styles.search}
    >
      <Icon name="find" />
      <Input
        placeholder="Find by name or keys"
        // Return would leave the dialog, which has nothing to submit.
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
          }
        }}
        className={styles.find}
      />
    </SearchField>
    <span aria-live="polite">
      <Button id={addId(FIND)} icon="keyboard" aria-pressed={isRecording} onPress={onRecord}>
        {isRecording ? 'Press the keys…' : 'Press keys to find'}
      </Button>
    </span>
  </div>
)
