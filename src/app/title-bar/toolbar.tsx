import type { FC, ReactNode } from 'react'

import { useAppearance } from '@components/appearance'
import { IconButton } from '@components/controls'
import { ProjectMenu, type ProjectMenuProps } from './project-menu'
import { SettingsMenu, type SettingsMenuProps } from './settings'
import styles from './title-bar.module.css'

export interface ToolbarProps
  extends
    ProjectMenuProps,
    Pick<
      SettingsMenuProps,
      'workspace' | 'onRenameWorkspace' | 'isOnPage' | 'onArrangePage' | 'onProjectSettings' | 'onAccess' | 'onKeymap'
    > {
  /** The way to Home, and the workspace that the window is in. */
  readonly place: ReactNode
  /** Goes to where the person was before, or nothing when they were nowhere else. */
  readonly onBack?: () => void
  /** Goes to where they came back from. */
  readonly onForward?: () => void
  /** Opens the search in everything. */
  readonly onSearch: () => void
  /** Whether the menu of the gear is open, which a key opens too. */
  readonly isSettingsOpen: boolean
  readonly onSettingsOpen: (isOpen: boolean) => void
  /** The app that is at work. */
  readonly agents: ReactNode
}

/** The title bar's controls: where the window is, with the way to other projects, and the settings. */
export const Toolbar: FC<ToolbarProps> = ({
  onBack,
  onForward,
  place,
  workspace,
  onRenameWorkspace,
  isOnPage,
  onArrangePage,
  onSearch,
  onProjectSettings,
  onAccess,
  onKeymap,
  isSettingsOpen,
  onSettingsOpen,
  agents,
  ...projects
}) => {
  const { project } = projects
  const { hasArrows } = useAppearance()
  return (
    <>
      {hasArrows && (
        <span className={styles.arrows}>
          <IconButton icon="left" isLarge label="Back" keysOf="back" isDisabled={!onBack} onPress={onBack} />
          <IconButton
            icon="right"
            isLarge
            label="Forward"
            keysOf="forward"
            isDisabled={!onForward}
            onPress={onForward}
          />
        </span>
      )}
      {place}
      <ProjectMenu {...projects} />
      <span data-tauri-drag-region className={styles.space} />
      {agents}
      <IconButton icon="find" isLarge label="Search" keysOf="searchAll" onPress={onSearch} />
      <SettingsMenu
        workspace={workspace}
        onRenameWorkspace={onRenameWorkspace}
        isOnPage={isOnPage}
        onArrangePage={onArrangePage}
        project={project}
        isOpen={isSettingsOpen}
        onOpenChange={onSettingsOpen}
        onProjectSettings={onProjectSettings}
        onAccess={onAccess}
        onKeymap={onKeymap}
      />
    </>
  )
}
