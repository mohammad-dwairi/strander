import type { FC } from 'react'

import { chooseArrows, useAppearance } from '@components/appearance'
import { Icon, IconButton, Menu, MenuItem, MenuSection } from '@components/controls'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import { useKnownUpdate } from '@records/update'
import styles from '../title-bar.module.css'
import { DocumentChoices } from './document-choices'
import { NotificationChoices } from './notification-choices'
import { ThemeChoices } from './theme-choices'
import { updateWords } from './update-words'

export interface SettingsMenuProps {
  readonly workspace: Workspace
  readonly onWorkspaceSettings: () => void
  /** Whether the page of the workspace is on screen. */
  readonly isOnPage: boolean
  /** Begins to move the parts of that page. */
  readonly onArrangePage: () => void
  /** The project on screen, or nothing for Home. */
  readonly project?: Project
  /** Whether it is open, which a key opens too. */
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  /** Opens the settings of the project on screen. */
  readonly onProjectSettings: () => void
  /** Opens what the person says about AI apps. */
  readonly onAccess: () => void
  /** Opens what there is about a newer Strander. */
  readonly onUpdate: () => void
  /** Opens the list of all keys. */
  readonly onKeymap: () => void
}

/** The menu of the gear: what is about the open project or workspace, and what holds for this Mac. */
export const SettingsMenu: FC<SettingsMenuProps> = ({
  workspace,
  onWorkspaceSettings,
  isOnPage,
  onArrangePage,
  project,
  isOpen,
  onOpenChange,
  onProjectSettings,
  onAccess,
  onUpdate,
  onKeymap
}) => {
  const { hasArrows } = useAppearance()
  const update = updateWords(useKnownUpdate())
  return (
    <Menu
      label="Settings"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      trigger={
        <span className={styles.way} data-dot={update.isNews || undefined}>
          <IconButton
            icon="gear"
            isLarge
            label={update.isNews ? 'Settings, an update is there' : 'Settings'}
            keysOf="settings"
          />
        </span>
      }
    >
      {!project && !workspace.isPersonal && (
        <MenuSection title={`Workspace: ${workspace.name}`}>
          <MenuItem icon={<Icon name="gear" />} name="Workspace settings…" onAction={onWorkspaceSettings} />
        </MenuSection>
      )}
      {isOnPage && (
        <MenuSection title="This page">
          <MenuItem icon={<Icon name="tidy" />} name="Arrange this page…" onAction={onArrangePage} />
        </MenuSection>
      )}
      {project && (
        <MenuSection title={`Project: ${project.details.name}`}>
          <MenuItem icon={<Icon name="gear" />} name="Project settings…" onAction={onProjectSettings} />
        </MenuSection>
      )}
      <MenuSection title="On this Mac">
        <MenuItem icon={<Icon name="download" />} name={update.name} onAction={onUpdate} />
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
