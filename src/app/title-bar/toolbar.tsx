import type { FC, ReactNode } from 'react'

import { useAppearance } from '@components/appearance'
import { IconButton } from '@components/controls'
import { SettingsMenu, type SettingsMenuProps } from './settings'
import styles from './title-bar.module.css'
import { Tray, type TrayProps } from './tray'

export interface ToolbarProps
  extends
    TrayProps,
    Pick<SettingsMenuProps, 'onRenameWorkspace' | 'onArrangePage' | 'onProjectSettings' | 'onAccess' | 'onKeymap'> {
  /** Goes to Home, or nothing where the tray is that of Home, and in a window that is for a workspace alone. */
  readonly onHome?: () => void
  /** Whether a reminder waits at Home. */
  readonly isDue: boolean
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

/** The title bar's controls: the way to Home, the workspace with its open projects, and what holds for the window. */
export const Toolbar: FC<ToolbarProps> = ({
  onBack,
  onForward,
  onHome,
  isDue,
  onRenameWorkspace,
  onArrangePage,
  onSearch,
  onProjectSettings,
  onAccess,
  onKeymap,
  isSettingsOpen,
  onSettingsOpen,
  agents,
  ...tray
}) => {
  const { workspace, isOnPage, project } = tray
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
      {onHome && (
        <span className={styles.way} data-due={isDue || undefined}>
          <IconButton
            icon="home"
            isLarge
            label={isDue ? 'Home, a reminder is due' : 'Home'}
            keysOf="home"
            onPress={onHome}
          />
        </span>
      )}
      <Tray {...tray} />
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
