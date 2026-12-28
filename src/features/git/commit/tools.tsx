import type { FC } from 'react'

import { IconButton } from '@components/controls'
import styles from '../git.module.css'

export interface ToolsProps {
  readonly canRollBack: boolean
  readonly onRefresh: () => void
  readonly onRollBack: () => void
  /** Shows what was changed in the one file that is selected, and is not there for any other choice. */
  readonly onShow?: () => void
  readonly onExpand: () => void
  readonly onCollapse: () => void
}

/** The tools above the changed files. */
export const Tools: FC<ToolsProps> = ({ canRollBack, onRefresh, onRollBack, onShow, onExpand, onCollapse }) => (
  <div className={styles.tools}>
    <IconButton icon="fetch" label="Refresh" onPress={onRefresh} />
    <IconButton icon="rollback" label="Rollback…" keysOf="rollback" isDisabled={!canRollBack} onPress={onRollBack} />
    <IconButton icon="diff" label="Show diff" keysOf="showDiff" isDisabled={!onShow} onPress={() => onShow?.()} />
    <span className={styles.line} />
    <IconButton icon="expand" label="Expand all" onPress={onExpand} />
    <IconButton icon="collapse" label="Collapse all" onPress={onCollapse} />
  </div>
)
