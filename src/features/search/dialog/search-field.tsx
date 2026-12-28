import type { FC, KeyboardEvent, Ref } from 'react'

import { Icon } from '@components/controls'
import styles from '../results/search-dialog.module.css'

export interface SearchFieldProps {
  readonly ref: Ref<HTMLInputElement>
  /** What it asks for, in words. */
  readonly ask: string
  readonly sought: string
  readonly onSought: (sought: string) => void
  readonly onKeyDown: (event: KeyboardEvent) => void
  readonly listId: string
  readonly hasRows: boolean
  /** The id of the row that is chosen. */
  readonly chosenId?: string
  /** How many were found, in words. */
  readonly count?: string
}

/** Where the person types what they look for. It keeps the focus while the arrows choose a row. */
export const SearchField: FC<SearchFieldProps> = ({
  ref,
  ask,
  sought,
  onSought,
  onKeyDown,
  listId,
  hasRows,
  chosenId,
  count
}) => (
  <div className={styles.field}>
    <Icon name="find" />
    <input
      ref={ref}
      autoFocus
      role="combobox"
      aria-label={ask}
      aria-autocomplete="list"
      aria-expanded={hasRows}
      aria-controls={listId}
      aria-activedescendant={chosenId}
      placeholder={ask}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      maxLength={200}
      value={sought}
      onChange={(event) => onSought(event.target.value)}
      onKeyDown={onKeyDown}
    />
    <span role="status" className={styles.count}>
      {count}
    </span>
  </div>
)
