import type { FC } from 'react'

import { Icon } from '@components/controls'
import { PickDialog } from '@components/lists'
import { useBranches } from '@records/git'
import type { BranchesProps } from './git-bar'
import { canCheckOut } from './recent'

export const AllBranches: FC<
  BranchesProps & {
    readonly onPick: (name: string) => void
    readonly onClose: () => void
  }
> = ({ codebase, current, onPick, onClose }) => {
  const { data = [] } = useBranches(codebase)
  return (
    <PickDialog
      title="Checkout"
      find="Find a branch"
      rows={data.filter(canCheckOut).map(({ name }) => ({
        id: name,
        name,
        icon: <Icon name={name === current ? 'check' : 'branch'} />
      }))}
      noMatch="No branch has these letters in its name."
      onPick={onPick}
      onClose={onClose}
    />
  )
}
