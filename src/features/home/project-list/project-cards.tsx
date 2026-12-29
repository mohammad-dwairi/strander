import type { FC } from 'react'
import { Button, ListBox, ListBoxItem } from 'react-aria-components'

import { Icon } from '@components/controls'
import type { Pulse } from '@ipc/types/pulse'
import { Mark } from '@records/project'
import { count, leftWords } from '@records/tracker'
import own from './project-cards.module.css'
import type { ProjectListProps } from './project-list'
import { useProjectMenu } from './use-project-menu'

interface ProjectCardsProps extends ProjectListProps {
  /** How far each one is, once that is counted. */
  readonly pulse?: Pulse
  readonly today: string
  /** Opens the page with all of them. */
  readonly onShowAll: () => void
}

/** Two rows of them. */
const MOST = 6

/** The projects that were open last, each with what it is about and how far it is. */
export const ProjectCards: FC<ProjectCardsProps> = ({
  projects,
  pulse,
  today,
  onOpen,
  onOpenWindow,
  onCreate,
  onShowAll
}) => {
  const { onContextMenu, menu } = useProjectMenu(projects, onOpenWindow)
  /** What the trackers of a project say of it. */
  const progressOf = (id: string) => {
    const progress = pulse?.projects.find(({ projectId }) => projectId === id)
    if (!progress) {
      return undefined
    }
    const sprint = pulse?.sprints.find(({ projectId }) => projectId === id)
    return {
      share: progress.done / progress.tickets,
      words: [
        ...(sprint ? [`Sprint ${sprint.number}, ${leftWords(sprint.days, today).toLowerCase()}`] : []),
        `${progress.done} of ${count(progress.tickets, 'ticket')} done`
      ].join(' · ')
    }
  }
  return (
    <section onContextMenu={onContextMenu}>
      {projects.length > 0 && (
        <ListBox
          aria-label="Projects"
          layout="grid"
          items={projects.slice(0, MOST)}
          dependencies={[pulse, today]}
          className={own.cards}
          onAction={(id) => onOpen(String(id))}
        >
          {({ id, colour, details: { name, description } }) => {
            const progress = progressOf(id)
            return (
              <ListBoxItem textValue={name} className={own.card}>
                <span className={own.name}>
                  <Mark name={name} colour={colour} size="medium" />
                  <span>{name}</span>
                </span>
                {description && <span className={own.about}>{description}</span>}
                {progress && (
                  <span className={own.progress}>
                    {progress.words}
                    <i>
                      <b style={{ width: `${100 * progress.share}%`, background: `var(--mark-${colour})` }} />
                    </i>
                  </span>
                )}
              </ListBoxItem>
            )
          }}
        </ListBox>
      )}
      <div className={own.more}>
        {projects.length > MOST && (
          <Button onPress={onShowAll}>
            All {projects.length} projects
            <Icon name="chevron-right" />
          </Button>
        )}
        <Button onPress={onCreate}>
          <Icon name="plus" />
          New project
        </Button>
      </div>
      {menu}
    </section>
  )
}
