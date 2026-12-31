import type { FC, Ref } from 'react'
import { Header, ListBox, ListBoxItem, ListBoxSection } from 'react-aria-components'

import { Marked } from '@components/lists'
import type { Workspace } from '@ipc/types/workspace'
import styles from './move-to.module.css'
import type { Place } from './places-in'

/** The places of one workspace. */
export interface PlacesOfWorkspace {
  readonly workspace: Workspace
  readonly rows: readonly Place[]
}

export interface PlacesProps {
  readonly ref?: Ref<HTMLDivElement>
  readonly groups: readonly PlacesOfWorkspace[]
  readonly chosenId?: string
  readonly onChoose: (id: string) => void
  /** Whether they were found by a name, so that each one has its whole path. */
  readonly isSearched: boolean
  readonly isReading: boolean
}

/** The places that something can go to, below the name of their workspace. */
export const Places: FC<PlacesProps> = ({ ref, groups, chosenId, onChoose, isSearched, isReading }) => (
  <ListBox
    ref={ref}
    aria-label="Places"
    className={styles.list}
    selectionMode="single"
    disallowEmptySelection
    selectedKeys={chosenId ? [chosenId] : []}
    onSelectionChange={(keys) => {
      for (const id of keys) {
        onChoose(String(id))
      }
    }}
    renderEmptyState={() =>
      isReading ? null : (
        <p className={styles.nothing}>
          {isSearched
            ? 'No other place has that name.'
            : 'There is no other place yet. Create a folder, a project, or a workspace first.'}
        </p>
      )
    }
  >
    {groups.map(({ workspace, rows }) => (
      <ListBoxSection key={workspace.id} id={`in ${workspace.id}`}>
        <Header className={styles.heading}>{workspace.name}</Header>
        {rows.map(({ id, name, path, depth, icon, isHere }) => (
          <ListBoxItem
            key={id}
            id={id}
            textValue={path}
            isDisabled={isHere}
            className={styles.row}
            style={{ paddingLeft: 8 + (isSearched ? 0 : depth * 24) }}
          >
            {icon}
            <span className={styles.name}>
              <Marked text={isSearched ? path : name} marks={[]} />
            </span>
            {isHere && <span className={styles.here}>It is here</span>}
          </ListBoxItem>
        ))}
      </ListBoxSection>
    ))}
  </ListBox>
)
