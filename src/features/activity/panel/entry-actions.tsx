import type { FC } from 'react'

import { IconButton } from '@components/controls'
import styles from './activity-panel.module.css'

interface EntryActionsProps {
  /** What was done to what, so that each button is told from those of the other entries. */
  readonly of: string
  /** Whether it was undone, so that it can be done again. */
  readonly isUndone: boolean
  readonly isPending: boolean
  /** Nothing where there are no words to compare. */
  readonly onShowChange?: () => void
  /** Nothing where it cannot be undone. */
  readonly onTurn?: () => void
}

/** What can be done with what an app did: always in sight, and quiet. */
export const EntryActions: FC<EntryActionsProps> = ({ of, isUndone, isPending, onShowChange, onTurn }) => (
  <span className={styles.actions}>
    {onShowChange && <IconButton icon="diff" label="Show changes" of={of} onPress={onShowChange} />}
    {onTurn && (
      <IconButton
        icon={isUndone ? 'redo' : 'undo'}
        label={isUndone ? 'Redo' : 'Undo'}
        of={of}
        isDisabled={isPending}
        onPress={onTurn}
      />
    )}
  </span>
)
