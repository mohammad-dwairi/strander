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

/** What is said of a project: how far its trackers are, or when something was done there last. */
const toldOf = (id: string, today: string, pulse?: Pulse) => {
  const isOf = ({ projectId }: { readonly projectId: string | null }) => projectId === id
  const progress = pulse?.projects.find(isOf)
  const sprint = progress && pulse?.sprints.find(isOf)
  const place = pulse?.places.find(isOf)
  const day = place && dayName(dayOf(new Date(place.at)), today)
  return {
    changed: day && `Changed ${day.replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase())}`,
    sprint: sprint && `Sprint ${sprint.number}, ${leftWords(sprint.days, today).toLowerCase()}`,
    done: progress && `${progress.done} of ${progress.tickets} done`,
    share: progress && progress.done / progress.tickets
  }
}

/** A project with what it is about and how far it is. Each has its place, also where nothing is said. */
export const ProjectCard: FC<ProjectCardProps> = ({ project, pulse, today, isSlim }) => {
  const { id, colour, details } = project
  const { changed, sprint, done, share } = toldOf(id, today, pulse)
  const first = isSlim ? (done ?? changed) : (sprint ?? changed)
  return (
    <ListBoxItem id={id} textValue={details.name} data-slim={isSlim || undefined} className={styles.card}>
      <span className={cards.title}>
        <Mark name={details.name} colour={colour} size={isSlim ? 20 : 24} />
        <span>{details.name}</span>
      </span>
      {!isSlim && details.description && <span className={styles.about}>{details.description}</span>}
      <span className={styles.told}>
        <span>{first}</span>
        {!isSlim && done && <span>{done}</span>}
      </span>
      <i data-none={share === undefined || undefined} className={`${cards.bar} ${styles.bar}`}>
        <b style={{ width: `${100 * (share ?? 0)}%`, background: `var(--project-${colour})` }} />
      </i>
    </ListBoxItem>
  )
}
