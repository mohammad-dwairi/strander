import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Hint, Icon, Menu, MenuItem } from '@components/controls'
import type { GitTasks } from '@records/git'
import styles from './branch-box.module.css'
import type { BranchesProps } from './git-bar'
import { Recent } from './recent'

interface BranchMenuProps extends BranchesProps {
  /** What is checked out, in words. */
  readonly name: string
  readonly tasks: GitTasks
  readonly onAll: () => void
  readonly onNew: () => void
  /** Nothing where no pull request can be created. */
  readonly onCreatePull?: () => void
}

/** What is checked out, with what can be done with the branches. */
export const BranchMenu: FC<BranchMenuProps> = ({ codebase, current, name, tasks, onAll, onNew, onCreatePull }) => {
  const isBusy = tasks.current !== undefined
  return (
    <Menu
      label="Branches"
      trigger={
        <Button aria-label={`Branch ${name}`} data-branch className={styles.branch}>
          <Icon name="branch" />
          <Hint text={name} className={styles.name}>
            {name}
          </Hint>
          <Icon name="chevron-down" />
        </Button>
      }
    >
      <Recent
        codebase={codebase}
        current={current}
        isBusy={isBusy}
        onSwitch={(name) => void tasks.run({ do: 'switch', name })}
        onAll={onAll}
      />
      <MenuItem icon={<Icon name="plus" />} name="New branch…" isDisabled={isBusy} onAction={onNew} />
      <MenuItem
        icon={<Icon name="fetch" />}
        name="Fetch"
        isDisabled={isBusy}
        onAction={() => void tasks.run({ do: 'fetch' })}
      />
      <MenuItem
        icon={<Icon name="pull" />}
        name="Pull"
        keysOf="pull"
        isDisabled={isBusy}
        onAction={() => void tasks.run({ do: 'pull', kind: 'usual' })}
      />
      <MenuItem
        icon={<Icon name="push" />}
        name="Push"
        keysOf="push"
        isDisabled={isBusy}
        onAction={() => void tasks.run({ do: 'push' })}
      />
      {onCreatePull && (
        <MenuItem
          icon={<Icon name="pull-request" />}
          name="Create pull request"
          isDisabled={isBusy}
          onAction={onCreatePull}
        />
      )}
    </Menu>
  )
}
