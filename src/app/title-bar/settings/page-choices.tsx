import type { FC } from 'react'

import { Icon, type IconName, MenuItem, MenuSection } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { homeParts, type PartId, togglePart, useHiddenParts, workspaceParts } from '@records/workspace'

interface PageChoicesProps {
  readonly workspace: Workspace
}

const icons: Record<PartId, IconName> = {
  projects: 'folder',
  needs: 'bell',
  activity: 'dots',
  finished: 'bars',
  sprints: 'curve',
  continue: 'clock'
}

/** What the page of the workspace shows, each part with a check while it is there. */
export const PageChoices: FC<PageChoicesProps> = ({ workspace: { id, isPersonal } }) => {
  const hidden = useHiddenParts(id)
  return (
    <MenuSection title="Shown on this page">
      {(isPersonal ? homeParts : workspaceParts).map((part) => (
        <MenuItem
          key={part.id}
          icon={<Icon name={icons[part.id]} />}
          name={part.name}
          isCurrent={!hidden.has(part.id)}
          onAction={() => togglePart(id, part.id)}
        />
      ))}
    </MenuSection>
  )
}
