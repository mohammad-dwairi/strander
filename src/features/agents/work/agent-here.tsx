import { type FC, use } from 'react'

import { stateOf } from '@records/agent'
import { StateDot } from '../card'
import styles from '../card/agents.module.css'
import { AgentWork, isOf } from './agent-work'

interface AgentHereProps {
  readonly id: string
}

/** The dot beside the name of what an app works on now. */
export const AgentHere: FC<AgentHereProps> = ({ id }) => {
  const { agents, now } = use(AgentWork)
  const agent = agents.find(({ about }) => isOf(about?.place, id))
  if (!agent) {
    return null
  }
  return (
    <span role="img" aria-label={`${agent.app} is here`} className={styles.here}>
      <StateDot state={stateOf(agent, now)} />
    </span>
  )
}
