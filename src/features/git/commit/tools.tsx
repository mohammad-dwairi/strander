import type { FC } from 'react'

import { Icon, IconButton, MenuItem, MoreMenu } from '@components/controls'
import { count } from '@records/words'
import styles from '../git.module.css'

export interface ToolsProps {
  /** How many of the files go into the commit. */
  readonly chosen: number
  readonly all: number
  readonly canRollBack: boolean
  readonly onRefresh: () => void
  readonly onRollBack: () => void
  /** Shows what was changed in the one file that is selected, and is not there for any other choice. */
  readonly onShow?: () => void
  readonly onExpand: () => void
  readonly onCollapse: () => void
}

/** What is above the changed files: how many are chosen, and what can be done with those that are selected. */
export const Tools: FC<ToolsProps> = ({
  chosen,
  all,
  canRollBack,
  onRefresh,
  onRollBack,
  onShow,
  onExpand,
  onCollapse
}) => (
  <div className={styles.tools}>
    <p className={styles.chosen}>{`${chosen} of ${count(all, 'file')} chosen`}</p>
    <IconButton icon="diff" label="Show diff" keysOf="showDiff" isDisabled={!onShow} onPress={() => onShow?.()} />
    <IconButton icon="rollback" label="Rollback" keysOf="rollback" isDisabled={!canRollBack} onPress={onRollBack} />
    <MoreMenu>
      <MenuItem icon={<Icon name="fetch" />} name="Refresh" onAction={onRefresh} />
      <MenuItem icon={<Icon name="expand" />} name="Expand all" onAction={onExpand} />
      <MenuItem icon={<Icon name="collapse" />} name="Collapse all" onAction={onCollapse} />
    </MoreMenu>
  </div>
)
