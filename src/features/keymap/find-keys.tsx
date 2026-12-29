import type { FC } from 'react'
import { Input, SearchField } from 'react-aria-components'

import styles from './keymap-dialog.module.css'

export interface FindKeysProps {
  readonly sought: string
  readonly onSought: (sought: string) => void
}

/** Finds an action by its name or by its keys. */
export const FindKeys: FC<FindKeysProps> = ({ sought, onSought }) => (
  <SearchField aria-label="Find by name or keys" autoFocus value={sought} onChange={onSought} className={styles.search}>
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
)
