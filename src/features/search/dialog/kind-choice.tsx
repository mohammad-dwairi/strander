import type { FC } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import { shownKeys } from '@components/keymap'
import styles from '../results/search-dialog.module.css'
import { type SearchKind, searchKinds } from './kinds'

export interface KindChoiceProps {
  readonly kinds: readonly SearchKind[]
  readonly kind: SearchKind
  readonly onKind: (kind: SearchKind) => void
}

/** What is looked for, in a row of tabs. */
export const KindChoice: FC<KindChoiceProps> = ({ kinds, kind, onKind }) => (
  <ToggleButtonGroup
    aria-label="Look for"
    className={styles.kinds}
    disallowEmptySelection
    selectedKeys={[kind]}
    onSelectionChange={(keys) => {
      const next = kinds.find((kind) => keys.has(kind))
      if (next) {
        onKind(next)
      }
    }}
  >
    {kinds.map((kind) => {
      const words = searchKinds[kind]
      const keys = 'action' in words && shownKeys(words.action)
      return (
        <ToggleButton key={kind} id={kind} className={styles.kind}>
          {words.name}
          {keys && <kbd>{keys}</kbd>}
        </ToggleButton>
      )
    })}
  </ToggleButtonGroup>
)
