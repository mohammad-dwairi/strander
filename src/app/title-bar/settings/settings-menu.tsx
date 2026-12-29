import type { FC } from 'react'

import { chooseArrows, useAppearance } from '@components/appearance'
import { Icon, IconButton, Menu, MenuItem, MenuSection } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { DocumentChoices } from './document-choices'
import { NotificationChoices } from './notification-choices'
import { ThemeChoices } from './theme-choices'

export interface SettingsMenuProps {
  /** The project on screen, or nothing for Home. */
  readonly project?: Project
  /** Whether it is open, which a key opens too. */
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  /** Opens the settings of the project on screen. */
  readonly onProjectSettings: () => void
  /** Opens what the person says about AI apps. */
  readonly onAccess: () => void
  /** Opens the list of all keys. */
  readonly onKeymap: () => void
}

/** The menu of the gear: what is about the open project, and what holds for this Mac. */
export const SettingsMenu: FC<SettingsMenuProps> = ({
  project,
  isOpen,
  onOpenChange,
  onProjectSettings,
  onAccess,
  onKeymap
}) => {
  const { hasArrows } = useAppearance()
  return (
    <Menu
      label="Settings"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      trigger={<IconButton icon="gear" isLarge label="Settings" keysOf="settings" />}
    >
      {project && (
        <MenuSection title={`Project: ${project.details.name}`}>
          <MenuItem icon={<Icon name="gear" />} name="Project settings…" onAction={onProjectSettings} />
        </MenuSection>
      )}
      <MenuSection title="On this Mac">
        <MenuItem icon={<Icon name="agent" />} name="AI access…" onAction={onAccess} />
        <MenuItem icon={<Icon name="keyboard" />} name="Keyboard shortcuts…" keysOf="keymap" onAction={onKeymap} />
        <MenuItem
          icon={<Icon name="left" />}
          name="Back and forward arrows"
          isCurrent={hasArrows}
          onAction={() => chooseArrows(!hasArrows)}
        />
        <NotificationChoices />
        <ThemeChoices />
        <DocumentChoices />
      </MenuSection>
    </Menu>
  )
}
