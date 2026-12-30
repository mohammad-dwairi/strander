import type { CSSProperties, FC } from 'react'
import { Button, ListBox, ListBoxItem } from 'react-aria-components'

import type { Project } from '@ipc/types/project'
import type { Pulse } from '@ipc/types/pulse'
import { Mark } from '@records/project'
import type { PartSize } from '@records/workspace'
import { Create } from '../cards'
import cards from '../cards/cards.module.css'
import { ProjectCard } from './project-card'
import styles from './projects.module.css'
import { useProjectMenu } from './use-project-menu'

export interface ProjectsProps {
  readonly size: PartSize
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

/** How many are shown: with the place of the next one they fill two rows. The rest is one press away. */
export const mostProjects = (size: PartSize) => (size === 'large' ? 5 : 3)

/** The projects that were open last: their names, how far they are, or all that is said of each. */
export const Projects: FC<ProjectsProps> = ({
  size,
  projects,
  pulse,
  today,
  onOpen,
  onOpenWindow,
  onCreate,
  onShowAll
}) => {
  const { onContextMenu, menu } = useProjectMenu(projects, onOpenWindow)
  const some = projects.slice(0, mostProjects(size))
  const isNames = size === 'small'
  return (
    <div onContextMenu={onContextMenu}>
      <div
        data-size={size}
        className={isNames ? `${cards.card} ${styles.list}` : styles.grid}
        style={{ '--count': some.length } as CSSProperties}
      >
        <ListBox
          aria-label="Projects"
          layout="grid"
          items={some}
          dependencies={[pulse, today, size]}
          className={isNames ? styles.names : styles.cards}
          onAction={(id) => onOpen(String(id))}
        >
          {(project) => {
            const { id, colour, details } = project
            return isNames ? (
              <ListBoxItem id={id} textValue={details.name} className={cards.row}>
                <Mark name={details.name} colour={colour} size={20} />
                <span className={cards.name}>{details.name}</span>
              </ListBoxItem>
            ) : (
              <ProjectCard id={id} project={project} pulse={pulse} today={today} isSlim={size === 'medium'} />
            )
          }}
        </ListBox>
        <Create name="New project" isRow={isNames} className={isNames ? undefined : styles.create} onPress={onCreate} />
      </div>
      {size === 'large' && projects.length > some.length && (
        <Button className={styles.all} onPress={onShowAll}>
          All {projects.length} projects
        </Button>
      )}
      {menu}
    </div>
  )
}
