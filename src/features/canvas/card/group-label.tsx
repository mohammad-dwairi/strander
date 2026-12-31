import type { FC } from 'react'

import { WritingField } from '@components/controls'
import { longest } from '@records/canvas'
import styles from '../board/board.module.css'
import type { CardEditing } from './card-editing'

export interface GroupLabelProps {
  readonly label: string
  readonly editing?: CardEditing
}

/** The name of a group, above it. */
export const GroupLabel: FC<GroupLabelProps> = ({ label, editing }) => (
  <div data-label className={styles.groupLabel}>
    {editing ? (
      <WritingField
        label="Name of the group"
        isLine
        value={label}
        onChange={(text) => editing.onText(text)}
        maxLength={Math.min(longest.label, editing.most)}
        placeholder="Name"
        autoFocus
      />
    ) : (
      label
    )}
  </div>
)
