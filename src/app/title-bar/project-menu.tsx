import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon, Menu, MenuItem, MenuLine, MenuSection } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { Mark } from '@records/project'
import styles from './title-bar.module.css'

export interface ProjectMenuProps {
  /** The project on screen, or nothing for Home. */
  readonly project?: Project
  /** The projects that have a tab, in the order of the tabs. */
  readonly open: readonly Project[]
  /** The others that the person opened last. */
  readonly recent: readonly Project[]
  readonly onGoTo: (id: string) => void
  /** Goes to the page with all projects. */
  readonly onShowAll: () => void
  /** Opens the project on screen in another window too. */
  readonly onOpenWindow: () => void
  /** Closes the project on screen. */
  readonly onCloseProject: () => void
}

/** Names the project on screen, and leads to the others. */
export const ProjectMenu: FC<ProjectMenuProps> = ({
  project,
  open,
  recent,
  onGoTo,
  onShowAll,
  onOpenWindow,
  onCloseProject
}) => {
  const name = project?.details.name
  const row = ({ id, colour, details }: Project) => (
    <MenuItem
      key={id}
      id={id}
      icon={<Mark name={details.name} colour={colour} size="small" />}
      name={details.name}
      isCurrent={id === project?.id}
      onAction={() => onGoTo(id)}
    />
  )
  return (
    <Menu
      label="Projects"
      trigger={
        <Button className={styles.switcher} aria-label={name && `${name}, go to another project`}>
          {project && <Mark name={project.details.name} colour={project.colour} size="medium" />}
          <span className={styles.name}>{name ?? 'Choose a project'}</span>
          <Icon name="chevron-down" />
        </Button>
      }
    >
      {open.length > 0 && <MenuSection title="Open projects">{open.map(row)}</MenuSection>}
      {recent.length > 0 && <MenuSection title="Recent projects">{recent.map(row)}</MenuSection>}
      {open.length + recent.length > 0 && <MenuLine />}
      <MenuItem icon={<Icon name="folder" />} name="All projects" onAction={onShowAll} />
      {project && <MenuItem icon={<Icon name="open" />} name="Open project in new window" onAction={onOpenWindow} />}
      {project && (
        <MenuItem icon={<Icon name="close" />} name="Close project" keysOf="closeProject" onAction={onCloseProject} />
      )}
    </Menu>
  )
}
