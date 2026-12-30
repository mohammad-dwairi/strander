import type { FC } from 'react'

import { useAppearance } from '@components/appearance'
import { IconButton } from '@components/controls'
import { SettingsMenu, type SettingsMenuProps } from './settings'
import styles from './title-bar.module.css'
import { Tray, type TrayProps } from './tray'

export interface ToolbarProps
  extends
    TrayProps,
    Pick<
      SettingsMenuProps,
      'onWorkspaceSettings' | 'onArrangePage' | 'onProjectSettings' | 'onAccess' | 'onUpdate' | 'onKeymap'
    > {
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
}

/** The title bar's controls: the way to Home, the workspace with its open projects, and what holds for the window. */
export const Toolbar: FC<ToolbarProps> = ({
  onBack,
  onForward,
  onHome,
  isDue,
  onWorkspaceSettings,
  onArrangePage,
  onSearch,
  onProjectSettings,
  onAccess,
  onUpdate,
  onKeymap,
  isSettingsOpen,
  onSettingsOpen,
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
        <span className={styles.way} data-dot={isDue || undefined}>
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
      <span className={styles.search}>
        <IconButton icon="find" isLarge label="Search" keysOf="searchAll" onPress={onSearch} />
      </span>
      <SettingsMenu
        workspace={workspace}
        onWorkspaceSettings={onWorkspaceSettings}
        isOnPage={isOnPage}
        onArrangePage={onArrangePage}
        project={project}
        isOpen={isSettingsOpen}
        onOpenChange={onSettingsOpen}
        onProjectSettings={onProjectSettings}
        onAccess={onAccess}
        onUpdate={onUpdate}
        onKeymap={onKeymap}
      />
    </>
  )
}
