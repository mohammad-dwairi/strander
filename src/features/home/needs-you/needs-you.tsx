import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Agent } from '@ipc/types/agent'
import type { LateTicket } from '@ipc/types/late-ticket'
import { onDay } from '@records/reminder'
import { KindMark } from '@records/tracker'
import type { PartSize } from '@records/workspace'
import { Group, Row } from '../cards'
import cards from '../cards/cards.module.css'
import type { Needs } from '../use-needs'
import own from './needs-you.module.css'
import { NextNeed } from './next-need'

export interface NeedsYouProps {
  readonly size: PartSize
  readonly needs: Needs
  readonly today: string
  readonly placeOf: (one: { readonly projectId: string | null }) => string | undefined
  readonly onAnswer: () => void
  readonly onOpenTicket: (ticket: LateTicket) => void
}

/** What waits for the person: the questions of AI apps, and the tickets whose day has come. */
export const NeedsYou: FC<NeedsYouProps> = ({ size, needs, today, placeOf, onAnswer, onOpenTicket }) => {
  const { asking, late, lateCount } = needs
  if (size === 'small') {
    return <NextNeed needs={needs} today={today} onAnswer={onAnswer} onOpenTicket={onOpenTicket} />
  }
  const askingRow = ({ id, app, status, about }: Agent) => {
    const place = size === 'large' && about ? placeOf(about) : undefined
    return (
      <li key={id}>
        <Row
          icon={
            <span className={own.asking}>
              <Icon name="answer" />
            </span>
          }
          name={status.is === 'asking' ? status.question.text : ''}
          place={place ? `${app}, in ${place}` : `${app} waits for your answer`}
          tone={size === 'large' ? undefined : 'waiting'}
          isStacked
          onPress={onAnswer}
        />
      </li>
    )
  }
  const lateRow = (ticket: LateTicket) => {
    const isToday = ticket.due === today
    const place = size === 'large' && isToday ? placeOf(ticket) : undefined
    return (
      <li key={ticket.id}>
        <Row
          icon={<KindMark kind={ticket.kind} />}
          lead={ticket.name}
          name={ticket.title}
          place={place ? `In ${place}` : isToday ? 'Due today' : `Was due ${onDay(ticket.due, today)}`}
          tone={isToday ? undefined : 'late'}
          isStacked
          onPress={() => onOpenTicket(ticket)}
        />
      </li>
    )
  }
  const unnamed = lateCount - late.length
  const more = unnamed > 0 && `${unnamed} more late or due today`
  if (size === 'medium') {
    return (
      <div data-size={size} className={cards.card}>
        <ul aria-label="Needs you" className={cards.list}>
          {asking.map(askingRow)}
          {late.map(lateRow)}
          {more && <li className={cards.more}>{more}</li>}
        </ul>
      </div>
    )
  }
  return (
    <div data-size={size} className={`${cards.card} ${cards.groups}`}>
      <Group title="Waiting for your answer" none="No AI app asks something.">
        {asking.map(askingRow)}
      </Group>
      <Group title="Late" none="Nothing is late.">
        {late.filter(({ due }) => due < today).map(lateRow)}
      </Group>
      <Group title="Due today" none="Nothing is due today." more={more}>
        {late.filter(({ due }) => due === today).map(lateRow)}
      </Group>
    </div>
  )
}
