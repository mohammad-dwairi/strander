import type { FC } from 'react'
import { ListBoxItem } from 'react-aria-components'

import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import { Mark } from '@records/project'
import { dayName, dayOf } from '@records/reminder'
import { leftWords } from '@records/tracker'
import cards from '../cards/cards.module.css'
import styles from './projects.module.css'

interface ProjectCardProps {
  readonly id: string
  readonly project: Project
  readonly pulse?: Pulse
  readonly today: string
  /** Whether there is room for its name and how far it is alone. */
  readonly isSlim: boolean
}

/**
 * What is said of a project: how far the sprint is that runs there, or else how far all of its trackers are and when
 * something was done there last. A card without room for the name of the sprint tells of the trackers.
 */
const toldOf = (id: string, today: string, isSlim: boolean, pulse?: Pulse) => {
  if (!pulse) {
    return {}
  }
  const isOf = ({ projectId }: { readonly projectId: string | null }) => projectId === id
  const sprint = isSlim ? undefined : pulse.sprints.find(isOf)
  const progress = sprint ? { tickets: sprint.tickets, done: sprint.finished.length } : pulse.projects.find(isOf)
  const { tickets, done } = progress ?? { tickets: 0, done: 0 }
  const place = pulse.places.find(isOf)
  const day = place && dayName(dayOf(new Date(place.at)), today)
  return {
    changed: day ? `Changed ${day.replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase())}` : 'No changes lately',
    sprint: sprint && `Sprint ${sprint.number}, ${leftWords(sprint.days, today).toLowerCase()}`,
    done: tickets > 0 ? `${done} of ${tickets} done` : 'No tickets',
    share: tickets > 0 ? done / tickets : 0
  }
}

/** A project with what it is about and how far it is. What a project does not have is said in its place, so that all look the same. */
export const ProjectCard: FC<ProjectCardProps> = ({ project, pulse, today, isSlim }) => {
  const { id, colour, details } = project
  const { changed, sprint, done, share = 0 } = toldOf(id, today, isSlim, pulse)
  return (
    <ListBoxItem id={id} textValue={details.name} data-slim={isSlim || undefined} className={styles.card}>
      <span className={cards.title}>
        <Mark name={details.name} colour={colour} size={isSlim ? 20 : 24} />
        <span>{details.name}</span>
      </span>
      {!isSlim && (
        <span data-none={!details.description || undefined} className={styles.about}>
          {details.description || 'No description yet'}
        </span>
      )}
      <span className={styles.told}>
        {!isSlim && <span>{sprint ?? changed}</span>}
        <span>{done}</span>
      </span>
      <i className={`${cards.bar} ${styles.bar}`}>
        <b style={{ width: `${100 * share}%`, background: `var(--project-${colour})` }} />
      </i>
    </ListBoxItem>
  )
}
