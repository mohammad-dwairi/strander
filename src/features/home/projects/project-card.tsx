import type { FC } from 'react'
import { ListBoxItem } from 'react-aria-components'

import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import { Mark } from '@records/project'
import { dayName, dayOf } from '@records/reminder'
import { count, leftWords } from '@records/tracker'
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

/** What the trackers of a project say of it, or without any when something was done there last. */
const toldOf = (
  id: string,
  today: string,
  isSlim: boolean,
  pulse?: Pulse
): { readonly words: string; readonly share?: number } | undefined => {
  const isOf = ({ projectId }: { readonly projectId: string | null }) => projectId === id
  const progress = pulse?.projects.find(isOf)
  if (progress) {
    const sprint = pulse?.sprints.find(isOf)
    const { done, tickets } = progress
    return {
      share: done / tickets,
      words: isSlim
        ? `${done} of ${tickets} done`
        : [
            ...(sprint ? [`Sprint ${sprint.number}, ${leftWords(sprint.days, today).toLowerCase()}`] : []),
            `${done} of ${count(tickets, 'ticket')} done`
          ].join(' · ')
    }
  }
  const place = pulse?.places.find(isOf)
  const day = place && dayName(dayOf(new Date(place.at)), today)
  return day ? { words: `Changed ${day.replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase())}` } : undefined
}

/** A project with what it is about and how far it is. */
export const ProjectCard: FC<ProjectCardProps> = ({ project, pulse, today, isSlim }) => {
  const { id, colour, details } = project
  const told = toldOf(id, today, isSlim, pulse)
  return (
    <ListBoxItem id={id} textValue={details.name} data-slim={isSlim || undefined} className={styles.card}>
      <span className={cards.title}>
        <Mark name={details.name} colour={colour} size="medium" />
        <span>{details.name}</span>
      </span>
      {!isSlim && details.description && <span className={styles.about}>{details.description}</span>}
      {told && (
        <span className={styles.told}>
          {told.words}
          {told.share !== undefined && (
            <i className={cards.bar}>
              <b style={{ width: `${100 * told.share}%`, background: `var(--mark-${colour})` }} />
            </i>
          )}
        </span>
      )}
    </ListBoxItem>
  )
}
