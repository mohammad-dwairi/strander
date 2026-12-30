import type { FC } from 'react'

import { IconButton, MenuItem, MoreMenu } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useOpenOnGitHub, usePullRequests } from '@records/pull-request'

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
      <IconButton icon="fetch" label="Refresh" isDisabled={isFetching} onPress={() => void refetch()} />
      <MoreMenu>
        <MenuItem name="Open on GitHub" onAction={() => page.mutate(null)} />
        <MenuItem name={`Turn off for ${name}`} onAction={onTurnOff} />
      </MoreMenu>
    </>
  )
}
