import type { FC } from 'react'

import { Icon, MenuItem } from '@components/controls'
import { type CodeFiles, useCodeFiles } from '@records/codebase'

interface BlameItemProps {
  readonly id: string
  readonly files: CodeFiles
}

/** Shows who wrote the lines of an open file, or hides it. */
export const BlameItem: FC<BlameItemProps> = ({ id, files }) => {
  const hasBlame = useCodeFiles(files).get(id)?.hasBlame
  return (
    <MenuItem
      icon={<Icon name="commit" />}
      name={hasBlame ? 'Hide blame' : 'Show blame'}
      keysOf="blame"
      onAction={() => files.switchBlame(id)}
    />
  )
}
