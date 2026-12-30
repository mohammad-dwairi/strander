import type { FC, ReactNode } from 'react'
import { Input, SearchField, ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import { Button, Icon, MenuItem, MenuLine, MoreMenu } from '@components/controls'
import type { TrackerDetails } from '@ipc/types/tracker-details'
import type { TrackerView } from '@records/tracker'
import { Swimlanes } from './swimlanes'
import styles from './tracker-page.module.css'

export interface TrackerHeaderProps {
  readonly details: TrackerDetails
  readonly view: TrackerView
  readonly onView: (change: Partial<TrackerView>) => void
  readonly showsBoard: boolean
  /** Whether there is a board, which a tracker with sprints has only while one runs. */
  readonly hasBoard: boolean
  readonly onShow: (shows: TrackerView['shows']) => void
  readonly onNew: () => void
  readonly onSwitchSprints: () => void
  readonly onRenameColumns: () => void
  readonly onRename: () => void
  readonly onOpenWindow: () => void
  readonly onDelete: () => void
  /** What pins it to a home page. */
  readonly pins: ReactNode
}

/** The name of a tracker, with what is shown of it and what can be done with it. */
export const TrackerHeader: FC<TrackerHeaderProps> = ({
  details: { name, usesSprints },
  view,
  onView,
  showsBoard,
  hasBoard,
  onShow,
  onNew,
  onSwitchSprints,
  onRenameColumns,
  onRename,
  onOpenWindow,
  onDelete,
  pins
}) => (
  <header className={styles.header}>
    <h1 className={`selectable ${styles.name}`}>{name}</h1>
    <ToggleButtonGroup
      aria-label="View"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[showsBoard ? 'board' : 'lists']}
      onSelectionChange={([shows]) => onShow(shows as TrackerView['shows'])}
      className={styles.views}
    >
      {(usesSprints ? (['lists', 'board'] as const) : (['board', 'lists'] as const)).map((shows) => (
        <ToggleButton key={shows} id={shows} className={styles.view}>
          {shows === 'board' ? 'Board' : usesSprints ? 'Backlog' : 'List'}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
    <SearchField
      aria-label="Find in this tracker"
      value={view.find}
      onChange={(find) => onView({ find })}
      className={styles.find}
    >
      <Icon name="find" />
      <Input placeholder="Find" className={styles.typed} />
    </SearchField>
    {showsBoard && <Swimlanes lanes={view.lanes} onLanes={(lanes) => onView({ lanes, closed: [] })} />}
    <Button kind="primary" onPress={onNew}>
      New item
    </Button>
    <MoreMenu>
      <MenuItem icon={<Icon name="clock" />} name="Use sprints" isCurrent={usesSprints} onAction={onSwitchSprints} />
      {hasBoard && <MenuItem icon={<Icon name="lanes" />} name="Rename columns" onAction={onRenameColumns} />}
      <MenuItem icon={<Icon name="pencil" />} name="Rename tracker…" onAction={onRename} />
      <MenuItem icon={<Icon name="open" />} name="Open in new window" onAction={onOpenWindow} />
      {pins}
      <MenuLine />
      <MenuItem isDanger icon={<Icon name="trash" />} name="Delete tracker…" onAction={onDelete} />
    </MoreMenu>
  </header>
)
