import type { FC, ReactNode } from 'react'

import { Icon } from '@components/controls'
import { StartCard, Starts } from '@components/nothing'
import type { HomeProps } from './home'

export type BeginProps = Pick<HomeProps, 'onCreateProject' | 'onShowAgents'> & {
  readonly onCreateWorkspace: () => void
}

/** What a person can begin with, one press each. It stays on Home until they dismiss it. */
export const Begin: FC<BeginProps> = ({ onCreateProject, onCreateWorkspace, onShowAgents }): ReactNode => (
  <Starts>
    <StartCard picture="project" icon={<Icon name="project" />} name="Create a project" onPress={onCreateProject}>
      A place for one thing that you work on, with its documents, canvases, and trackers.
    </StartCard>
    <StartCard
      picture="workspace"
      icon={<Icon name="workspace" />}
      name="Create a workspace"
      onPress={onCreateWorkspace}
    >
      For what you do with others or for a company. It keeps its own projects.
    </StartCard>
    <StartCard picture="agent" icon={<Icon name="agent" />} name="Connect an AI app" onPress={onShowAgents}>
      Claude Code or Codex reads and writes here with you. You choose what it may do.
    </StartCard>
  </Starts>
)
