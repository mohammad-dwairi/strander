import type { FC } from 'react'

import type { NamedTicket } from '@ipc/types/named-ticket'
import type { Project } from '@ipc/types/project'
import type { RunningSprint } from '@ipc/types/running-sprint'
import { KindMark, leftWords } from '@records/tracker'
import type { PartSize } from '@records/workspace'
import { Row } from '../cards'
import cards from '../cards/cards.module.css'
import styles from './numbers.module.css'
import { SprintChart } from './sprint-chart'

interface SprintsProps {
  readonly size: PartSize
  /** At least one. */
  readonly sprints: readonly RunningSprint[]
  readonly projects: readonly Project[]
  readonly today: string
  readonly onOpenTicket: (ticket: NamedTicket) => void
}

/** The most sprints that are drawn, so that the page of a large workspace stays short. */
const MOST = { medium: 2, large: 3 }

/** What is left of the sprints that run: of the oldest in one number, and of a few as a line. */
export const Sprints: FC<SprintsProps> = ({ size, sprints, projects, today, onOpenTicket }) => {
  const projectOf = ({ projectId }: RunningSprint) => projects.find(({ id }) => id === projectId)
  const colourOf = (sprint: RunningSprint) => {
    const project = projectOf(sprint)
    return project ? `var(--project-${project.colour})` : 'var(--line-field)'
  }
  const titleOf = (sprint: RunningSprint) =>
    [`Sprint ${sprint.number}`, projectOf(sprint)?.details.name].filter(Boolean).join(' of ')
  if (size === 'small') {
    const [sprint] = sprints
    const { tickets, finished, days } = sprint
    return (
      <div data-size={size} className={`${cards.card} ${cards.glance}`}>
        <p className={cards.number}>
          {tickets - finished.length}
          <span>of {tickets} left</span>
        </p>
        <div className={cards.next}>
          <p className={styles.strand} style={{ borderColor: colourOf(sprint) }}>
            {titleOf(sprint)}
          </p>
          <p className={cards.about}>{leftWords(days, today)}</p>
          <span aria-hidden className={cards.bar}>
            <b style={{ width: `${(100 * finished.length) / tickets}%`, background: colourOf(sprint) }} />
          </span>
        </div>
      </div>
    )
  }
  if (size === 'medium') {
    return (
      <div data-size={size} className={`${cards.card} ${styles.sprints}`}>
        {sprints.slice(0, MOST.medium).map((sprint) => (
          <SprintChart
            key={sprint.trackerId}
            sprint={sprint}
            title={titleOf(sprint)}
            colour={colourOf(sprint)}
            today={today}
          />
        ))}
      </div>
    )
  }
  return (
    <div data-size={size} className={cards.card}>
      <div className={`${styles.sprints} ${cards.groups}`}>
        {sprints.slice(0, MOST.large).map((sprint) => (
          <div key={sprint.trackerId}>
            <SprintChart sprint={sprint} title={titleOf(sprint)} colour={colourOf(sprint)} today={today} />
            <h3 className={cards.heading}>Under way</h3>
            {sprint.underWay.length === 0 && <p className={cards.none}>Nothing is.</p>}
            <ul aria-label={`Under way in ${titleOf(sprint)}`} className={cards.list}>
              {sprint.underWay.map((ticket) => (
                <li key={ticket.id}>
                  <Row
                    icon={<KindMark kind={ticket.kind} />}
                    lead={ticket.name}
                    name={ticket.title}
                    onPress={() => onOpenTicket(ticket)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {sprints.length > MOST.large && (
        <p className={cards.about}>{`${MOST.large} of ${sprints.length} sprints that run`}</p>
      )}
    </div>
  )
}
