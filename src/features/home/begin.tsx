import type { FC, ReactNode } from 'react'

import { Icon } from '@components/controls'
import { StartCard } from './cards'
import cards from './cards/cards.module.css'
import type { HomeProps } from './home'

export type BeginProps = Pick<HomeProps, 'onCreateProject' | 'onShowAgents'> & {
  readonly onCreateWorkspace: () => void
}

/** What a person can begin with on the first day, one press each. */
export const Begin: FC<BeginProps> = ({ onCreateProject, onCreateWorkspace, onShowAgents }): ReactNode => (
  <div className={cards.starts}>
    <StartCard icon={<Icon name="folder" />} name="Create a project" onPress={onCreateProject}>
      A place for one thing that you work on, with its documents, canvases and trackers.
    </StartCard>
    <StartCard icon={<Icon name="person" />} name="Create a workspace" onPress={onCreateWorkspace}>
      For what you do with others or for a company. It keeps its own projects.
    </StartCard>
    <StartCard icon={<Icon name="agent" />} name="Connect an AI app" onPress={onShowAgents}>
      Claude Code or Codex reads and writes here with you. You choose what it may do.
    </StartCard>
  </div>
)
