import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, Menu, MenuItem, MenuLine, MenuSection } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { Strand } from '@records/project'
import styles from './tray.module.css'

export interface ProjectMenuProps {
  /** The project on screen, or nothing for the page of the workspace. */
  readonly project?: Project
  /** The open projects that find no room in the tray. */
  readonly hidden: readonly Project[]
  /** The projects that are not open, the one that the person was in last first. */
  readonly recent: readonly Project[]
  readonly onGoTo: (id: string) => void
  /** Goes to the page with all projects. */
  readonly onShowAll: () => void
  /** Opens the project on screen in another window too. */
  readonly onOpenWindow: () => void
  /** Closes the project on screen. */
  readonly onCloseProject: () => void
}

/** The arrow at the end of the tray, which leads to the projects that are not in it, and counts the open ones. */
export const ProjectMenu: FC<ProjectMenuProps> = ({
  project,
  hidden,
  recent,
  onGoTo,
  onShowAll,
  onOpenWindow,
  onCloseProject
}) => {
  const count = hidden.length
  const row = ({ id, colour, details: { name } }: Project) => (
    <MenuItem key={id} id={id} icon={<Strand colour={colour} />} name={name} onAction={() => onGoTo(id)} />
  )
  return (
    <Menu
      label="Projects"
      trigger={
        <Button
          data-kept
          aria-label={count > 0 ? `Choose a project, ${count} more open` : 'Choose a project'}
          className={styles.arrow}
        >
          {count > 0 && <span className={styles.count}>+{count}</span>}
          <Icon name="chevron-down" />
        </Button>
      }
    >
      {count > 0 && <MenuSection title="Open projects">{hidden.map(row)}</MenuSection>}
      {recent.length > 0 && <MenuSection title="Recent projects">{recent.map(row)}</MenuSection>}
      {count + recent.length > 0 && <MenuLine />}
      <MenuItem icon={<Icon name="project" />} name="All projects" onAction={onShowAll} />
      {project && <MenuItem icon={<Icon name="open" />} name="Open project in new window" onAction={onOpenWindow} />}
      {project && (
        <MenuItem icon={<Icon name="close" />} name="Close project" keysOf="closeProject" onAction={onCloseProject} />
      )}
    </Menu>
  )
}
