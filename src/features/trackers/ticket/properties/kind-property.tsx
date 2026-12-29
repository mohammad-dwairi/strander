import type { FC } from 'react'

import { MenuItem } from '@components/controls'
import type { TicketProperty } from '@ipc/types/ticket-property'
import type { TicketSummary } from '@ipc/types/ticket-summary'
import { isWork, KindMark, ticketWords, workKinds } from '@records/tracker'
import { Choice } from './choice'
import { Mark } from './mark'
import { Row } from './row'
import styles from './ticket-properties.module.css'

export interface KindPropertyProps {
  readonly summary: TicketSummary
  readonly set: (...properties: TicketProperty[]) => void
}

/** What kind of ticket it is. That of an epic or a subtask stays. */
export const KindProperty: FC<KindPropertyProps> = ({ summary, set }) => {
  const { kind } = summary
  if (!isWork(summary)) {
    return (
      <Row name="Type">
        <span className={styles.still}>
          <Mark>
            <KindMark kind={kind} />
          </Mark>
          {ticketWords[kind]}
        </span>
      </Row>
    )
  }
  return (
    <Choice
      name="Type"
      value={
        <>
          <Mark>
            <KindMark kind={kind} />
          </Mark>
          {ticketWords[kind]}
        </>
      }
    >
      {workKinds.map((one) => (
        <MenuItem
          key={one}
          icon={<KindMark kind={one} />}
          name={ticketWords[one]}
          isCurrent={one === kind}
          onAction={() => set({ name: 'kind', value: one })}
        />
      ))}
    </Choice>
  )
}
