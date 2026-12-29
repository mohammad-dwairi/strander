import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import { FindMenu } from '@components/lists'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { EpicDot, isWork, type Work } from '@records/tracker'
import { Mark } from './mark'
import { Row } from './row'
import styles from './ticket-properties.module.css'

const NO_EPIC = 'none'

export interface EpicPropertyProps {
  readonly work: Work
  readonly summary: TicketSummary
  readonly set: (...properties: TicketProperty[]) => void
  readonly onOpen: (ticketId: string) => void
}

/** The epic that a ticket is in, with the way to it. */
export const EpicProperty: FC<EpicPropertyProps> = ({ work, summary, set, onOpen }) => {
  const epic = work.epicOf(summary)
  return (
    <>
      {isWork(summary) && (
        <Row name="Epic">
          <FindMenu
            label="Epic"
            trigger={
              <Button aria-label="Epic" className={styles.value}>
                {epic ? (
                  <>
                    <Mark>
                      <EpicDot colour={epic.colour} />
                    </Mark>
                    <span className={styles.cut}>{epic.title}</span>
                  </>
                ) : (
                  'None'
                )}
              </Button>
            }
            rows={[
              { id: NO_EPIC, name: 'None', isCurrent: !epic },
              ...work.epics.map(({ id, title, colour }) => ({
                id,
                name: title,
                icon: <EpicDot colour={colour} />,
                isCurrent: id === epic?.id
              }))
            ]}
            onPick={(id) => set({ name: 'epic', value: id === NO_EPIC ? null : id })}
          />
        </Row>
      )}
      {epic && (
        <Row name="">
          <Button className={styles.value} onPress={() => onOpen(epic.id)}>
            <Icon name="right" />
            Open the epic
          </Button>
        </Row>
      )}
    </>
  )
}
