import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { PinnedIcon, usePinMenu } from '@features/pins'
import type { Pin } from '@ipc/types/pin'
import type { PartSize } from '@records/workspace'
import { KindPicture, Row } from '../cards'
import cards from '../cards/cards.module.css'
import own from './pinned.module.css'

interface PinnedProps {
  readonly size: PartSize
  readonly workspaceId: string
  readonly pins: readonly Pin[]
  readonly placeOf: (pin: Pin) => string | undefined
  readonly onOpen: (pin: Pin) => void
}

/** What the person pinned to this page: the names, with where each is, or with a picture of its kind. */
export const Pinned: FC<PinnedProps> = ({ size, workspaceId, pins, placeOf, onOpen }) => {
  const { openMenu, menu } = usePinMenu(workspaceId, 'home', onOpen)
  if (size === 'small') {
    return (
      <>
        <div data-size={size} className={cards.card}>
          <ul aria-label="Pinned" className={cards.list}>
            {pins.map((pin) => (
              <li key={pin.id} onContextMenu={(event) => openMenu(event, pin)}>
                <Row icon={<PinnedIcon pin={pin} />} name={pin.title} onPress={() => onOpen(pin)} />
              </li>
            ))}
          </ul>
        </div>
        {menu}
      </>
    )
  }
  return (
    <>
      <ul aria-label="Pinned" data-size={size} className={`${cards.grid} ${own.pins}`}>
        {pins.map((pin) => (
          <li key={pin.id} onContextMenu={(event) => openMenu(event, pin)}>
            <Button className={`${cards.press} ${own.pin}`} onPress={() => onOpen(pin)}>
              {size === 'large' && (
                <span className={own.picture}>
                  <KindPicture kind={pin.kind} />
                </span>
              )}
              <span className={own.named}>
                <PinnedIcon pin={pin} />
                <span className={cards.next}>
                  <span className={cards.name}>{pin.title}</span>
                  <span className={cards.about}>{placeOf(pin)}</span>
                </span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
      {menu}
    </>
  )
}
