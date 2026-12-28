import { type FC, useRef, useState } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import { copyText } from '@components/clipboard'
import { Button } from '@components/controls'
import type { Helper } from '@ipc/types/helper'
import { type Client, clients, commandFor } from '@records/agent'
import styles from './access.module.css'

interface ConnectProps {
  readonly helper: Helper
}

export const Connect: FC<ConnectProps> = ({ helper }) => {
  const [client, setClient] = useState<Client>('claude')
  const [copied, setCopied] = useState<Client>()
  const shown = useRef<HTMLElement>(null)
  const command = commandFor(client, helper)
  return (
    <section>
      <h3 className={styles.heading}>Connect an app</h3>
      <ToggleButtonGroup
        aria-label="App"
        className={styles.clients}
        disallowEmptySelection
        selectedKeys={[client]}
        onSelectionChange={(keys) => setClient(clients.find(({ id }) => keys.has(id))!.id)}
      >
        {clients.map(({ id, name }) => (
          <ToggleButton key={id} id={id} className={styles.client}>
            {name}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <p className={styles.how}>
        {client === 'other' ? 'Give the app this command as a local MCP server.' : 'Run this once in a terminal.'}
      </p>
      <div className={styles.command}>
        <code ref={shown} className={`selectable ${styles.code}`}>
          {command}
        </code>
        <Button
          onPress={() => {
            if (copyText(command, shown.current!)) {
              setCopied(client)
            }
          }}
        >
          {copied === client ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </section>
  )
}
