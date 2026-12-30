import { type FC, useState } from 'react'

import { type Client, clients, useAgents } from '@records/agent'
import { AppList, type AppListProps } from './app-list'
import { ChooseApp } from './choose-app'
import { type AddingProps, ConnectApp } from './connect-app'
import { PanelFrame } from './panel-frame'

export type AgentsPanelProps = Omit<AppListProps, 'state' | 'onConnect'> & AddingProps

/** The way to connect an app, as far as the person is on it. */
interface Way {
  readonly client?: Client
  /** The apps that were here before it. */
  readonly before: ReadonlySet<string>
}

/** The apps that use Strander and what they ask, or how to connect one. */
export const AgentsPanel: FC<AgentsPanelProps> = ({ added, onAdd, onHide, ...list }) => {
  const state = useAgents()
  const [way, setWay] = useState<Way>()
  if (!state) {
    return null
  }
  const { agents, allowed } = state
  const go = (client?: Client) => setWay({ client, before: new Set(agents.map(({ id }) => id)) })
  // Once the app that the person connects is there, the way to it is over.
  if (way && agents.some(({ id }) => !way.before.has(id))) {
    setWay(undefined)
  }
  const client = clients.find(({ id }) => id === way?.client)
  if (client) {
    return (
      <PanelFrame
        title={client.id === 'other' ? 'Connect another app' : `Connect ${client.name}`}
        onBack={() => go()}
        onHide={onHide}
      >
        <ConnectApp key={client.id} client={client} state={state} added={added} onAdd={onAdd} />
      </PanelFrame>
    )
  }
  const isFirst = agents.length === 0 && allowed.length === 0
  if (isFirst || way) {
    return (
      <PanelFrame
        title={isFirst ? 'AI apps' : 'Connect an app'}
        onBack={isFirst ? undefined : () => setWay(undefined)}
        onHide={onHide}
      >
        <ChooseApp onChoose={go} />
      </PanelFrame>
    )
  }
  return <AppList state={state} onConnect={() => go()} onHide={onHide} {...list} />
}
