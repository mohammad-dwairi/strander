import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { onDay } from '@records/reminder'
import cards from '../cards/cards.module.css'
import type { NeedsYouProps } from './needs-you'

type NextNeedProps = Pick<NeedsYouProps, 'needs' | 'today' | 'onAnswer' | 'onOpenTicket'>

/** How much waits for the person, and the first of it. */
export const NextNeed: FC<NextNeedProps> = ({ needs: { asking, late, count }, today, onAnswer, onOpenTicket }) => {
  const [agent] = asking
  const [ticket] = late
  const isAsking = agent?.status.is === 'asking' && agent.status
  return (
    <Button
      data-size="small"
      className={`${cards.press} ${cards.glance}`}
      onPress={isAsking ? onAnswer : () => onOpenTicket(ticket)}
    >
      <span className={cards.number}>
        {count}
        <span>{count === 1 ? 'thing' : 'things'}</span>
      </span>
      <span className={cards.next}>
        <span className={cards.name}>{isAsking ? isAsking.question.text : `${ticket.name} ${ticket.title}`}</span>
        {isAsking ? (
          <span data-tone="waiting" className={cards.about}>{`${agent.app} asks`}</span>
        ) : (
          <span data-tone={ticket.due === today ? undefined : 'late'} className={cards.about}>
            {ticket.due === today ? 'Due today' : `Was due ${onDay(ticket.due, today)}`}
          </span>
        )}
      </span>
    </Button>
  )
}
