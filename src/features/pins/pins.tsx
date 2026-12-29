import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Banner, Icon } from '@components/controls'
import type { Pin } from '@ipc/types/pin'
import { usePins } from '@records/pin'
import { errorWords } from '@records/words'
import { PinnedIcon } from './pinned-icon'
import styles from './pins.module.css'
import { usePinMenu } from './use-pin-menu'

export interface PinsProps {
  readonly workspaceId: string
  readonly projectId: string
  readonly onOpen: (pin: Pin) => void
}

/** What the person pinned to the home page of a project. Nothing is drawn where there is none. */
export const Pins: FC<PinsProps> = ({ workspaceId, projectId, onOpen }) => {
  const { data: pins = [], error, refetch } = usePins({ workspaceId, projectId })
  const { openMenu, menu } = usePinMenu(workspaceId, 'project', onOpen)
  if (error) {
    return <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
  }
  if (pins.length === 0) {
    return null
  }
  return (
    <section aria-label="Pinned">
      <h2 className={styles.label}>
        <Icon name="pin" />
        Pinned
      </h2>
      <ul aria-label="Pinned" className={styles.pins}>
        {pins.map((pin) => (
          <li key={pin.id} onContextMenu={(event) => openMenu(event, pin)}>
            <Button className={styles.pin} onPress={() => onOpen(pin)}>
              <PinnedIcon pin={pin} />
              <span className={styles.title}>{pin.title}</span>
            </Button>
          </li>
        ))}
      </ul>
      {menu}
    </section>
  )
}
