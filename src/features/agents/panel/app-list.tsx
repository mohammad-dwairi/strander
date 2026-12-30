import type { FC } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { Icon, IconButton } from '@components/controls'
import type { AgentsState } from '@ipc/types/agents-state'
import { byUrgency } from '@records/agent'
import { AgentCard, type AgentCardProps } from '../card'
import { AccessFooter } from './access-footer'
import styles from './panel.module.css'
import { PanelFrame } from './panel-frame'

export interface AppListProps extends Omit<AgentCardProps, 'agent'> {
  readonly state: AgentsState
  readonly onConnect: () => void
  /** Opens what the person allowed. */
  readonly onAccess: () => void
  readonly onHide: () => void
}

/** The apps that did something, the one that needs the person first. */
export const AppList: FC<AppListProps> = ({ state, onConnect, onAccess, onHide, ...card }) => (
  <PanelFrame
    title="AI apps"
    action={<IconButton icon="plus" label="Connect an app" onPress={onConnect} />}
    onHide={onHide}
    footer={
      <AccessFooter isOn={state.isOn}>
        <RowButton className={styles.allowed} onPress={onAccess}>
          <Icon name="gear" />
          Allowed apps…
        </RowButton>
      </AccessFooter>
    }
  >
    {state.agents.length === 0 ? (
      <p className={styles.quiet}>No app has used Strander since it was opened.</p>
    ) : (
      byUrgency(state.agents, card.now).map((agent) => <AgentCard key={agent.id} agent={agent} {...card} />)
    )}
  </PanelFrame>
)
