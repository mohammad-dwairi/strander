import type { FC } from 'react'

import { MenuItem, MoreMenu } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useOpenOnGitHub, usePullRequests } from '@records/pull-request'
import { Refresh } from '../refresh'

interface ToolsProps {
  readonly codebase: CodebaseOfProject
  readonly name: string
  readonly onTurnOff: () => void
}

export const Tools: FC<ToolsProps> = ({ codebase, name, onTurnOff }) => {
  const { refetch, isFetching } = usePullRequests(codebase)
  const page = useOpenOnGitHub(codebase)
  return (
    <>
      <Refresh isFetching={isFetching} onAgain={refetch} />
      <MoreMenu>
        <MenuItem name="Open on GitHub" onAction={() => page.mutate(null)} />
        <MenuItem name={`Turn off for ${name}`} onAction={onTurnOff} />
      </MoreMenu>
    </>
  )
}
