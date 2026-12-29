import type { FC } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import type { ItemKind } from '@ipc/types/item-kind'
import { kindWords, projectKinds } from '@records/item'
import styles from '../contents.module.css'

export interface KindFilterProps {
  /** The kinds that there are. */
  readonly kinds: readonly ItemKind[]
  /** The one that is shown, or nothing for all of them. */
  readonly kind?: ItemKind
  readonly onKind: (kind?: ItemKind) => void
}

/** Chooses which kind of item the contents show. */
export const KindFilter: FC<KindFilterProps> = ({ kinds, kind, onKind }) => (
  <ToggleButtonGroup
    aria-label="Show"
    className={styles.filter}
    disallowEmptySelection
    selectedKeys={[kind ?? 'all']}
    onSelectionChange={(keys) => onKind(projectKinds.find((kind) => keys.has(kind)))}
  >
    <ToggleButton id="all" className={styles.choice}>
      All
    </ToggleButton>
    {kinds.map((kind) => (
      <ToggleButton key={kind} id={kind} className={styles.choice}>
        {kindWords[kind].many}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
)
