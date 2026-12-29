import type { FC } from 'react'
import { Button, ListBox, ListBoxItem } from 'react-aria-components'

import { Icon } from '@components/controls'
import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import { Mark } from '@records/project'
import type { PartSize } from '@records/workspace'
import cards from '../cards/cards.module.css'
import { ProjectCard } from './project-card'
import styles from './projects.module.css'
import { useProjectMenu } from './use-project-menu'

export interface ProjectsProps {
  readonly size: PartSize
  /** Whether they are the person's own, whose names say enough where there is little room. */
  readonly isHome: boolean
  /** All of them, the one that was open last first, and at least one. */
  readonly projects: readonly Project[]
  /** How far each one is, once that is counted. */
  readonly pulse?: Pulse
  readonly today: string
  readonly onOpen: (id: string) => void
  /** Opens a project in another window. */
  readonly onOpenWindow: (id: string) => void
  readonly onCreate: () => void
  /** Opens the page with all of them. */
  readonly onShowAll: () => void
}

/** How many are shown, which is as many as there is room for. */
export const mostOf = (size: PartSize, isHome: boolean) => ({ small: 4, medium: isHome ? 8 : 4, large: 6 })[size]

/** The projects that were open last: their names, how far they are, or all that is said of each. */
export const Projects: FC<ProjectsProps> = ({
  size,
  isHome,
  projects,
  pulse,
  today,
  onOpen,
  onOpenWindow,
  onCreate,
  onShowAll
}) => {
  const { onContextMenu, menu } = useProjectMenu(projects, onOpenWindow)
  const most = mostOf(size, isHome)
  const isNames = size === 'small' || (size === 'medium' && isHome)
  const look = isNames ? `${cards.card} ${styles.names}` : size === 'large' ? styles.cards : styles.slim
  return (
    <div onContextMenu={onContextMenu}>
      <ListBox
        aria-label="Projects"
        layout="grid"
        items={projects.slice(0, most)}
        dependencies={[pulse, today, size, isHome]}
        data-size={size}
        className={look}
        onAction={(id) => onOpen(String(id))}
      >
        {(project) => {
          const { id, colour, details } = project
          return isNames ? (
            <ListBoxItem id={id} textValue={details.name} className={cards.row}>
              <Mark name={details.name} colour={colour} size="medium" />
              <span className={cards.name}>{details.name}</span>
            </ListBoxItem>
          ) : (
            <ProjectCard id={id} project={project} pulse={pulse} today={today} isSlim={size === 'medium'} />
          )
        }}
      </ListBox>
      {size === 'large' && (
        <div className={styles.more}>
          {projects.length > most && (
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
      )}
      {menu}
    </div>
  )
}
