import type { FC } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { Icon } from '@components/controls'
import { type Client, clients } from '@records/agent'
import styles from './panel.module.css'

interface ChooseAppProps {
  readonly onChoose: (client: Client) => void
}

/** The apps that can be connected. */
export const ChooseApp: FC<ChooseAppProps> = ({ onChoose }) => (
  <div className={styles.start}>
    <p>Connect the AI app you already use. It can then read and change what is in Strander, and ask you here.</p>
    <ul aria-label="Apps to connect" className={styles.clients}>
      {clients.map(({ id, name }) => (
        <li key={id}>
          <RowButton className={styles.client} onPress={() => onChoose(id)}>
            <Icon name="agent" />
            <span className={styles.word}>{name}</span>
            <Icon name="chevron-right" />
          </RowButton>
        </li>
      ))}
    </ul>
    <p className={styles.small}>Each app asks you once before it can do anything.</p>
  </div>
)
