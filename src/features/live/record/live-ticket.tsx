import type { FC, ReactNode } from 'react'

import { StateWord, useWork } from '@records/tracker'
import { Part } from '../part'
import type { OfTracker } from './live-record'

export const LiveTicket: FC<OfTracker & { readonly id: string; readonly icon: ReactNode }> = ({
  tracker,
  id,
  fact,
  ...part
}) => {
  const work = useWork([tracker]).works.get(tracker.id)
  const ticket = work?.ticket(id)
  const isTold = ticket && ticket.kind !== 'epic'
  return (
    <Part
      {...part}
      knot="kind-tracker"
      fact={
        <>
          {fact}
          {isTold && <StateWord {...work!.columnOf(ticket)} />}
        </>
      }
    />
  )
}
