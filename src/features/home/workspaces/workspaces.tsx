import { type FC, useState } from 'react'
import type { PressEvent } from 'react-aria-components'

import { ContextMenu, Icon, MenuItem } from '@components/controls'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import type { PartSize } from '@records/workspace'
import { Create } from '../cards'
import cards from '../cards/cards.module.css'
import { WorkspaceCard } from './workspace-card'
import { WorkspaceRow } from './workspace-row'
import own from './workspaces.module.css'

/** What a person can do with the workspaces from Home. */
export interface WorkspaceActions {
  /** Opens it in this window, or in a new one. */
  readonly onEnter: (id: string, isInNew: boolean) => void
  readonly onEnterNewWindow: (id: string) => void
  readonly onSettings: (id: string) => void
  readonly onCreate: () => void
}

interface WorkspacesProps extends WorkspaceActions {
  readonly size: PartSize
  /** All of them but Home. */
  readonly workspaces: readonly Workspace[]
  readonly now: Date
  /** Puts the projects of a workspace that were open last first. */
  readonly recentFirst: (workspaceId: string, projects: readonly Project[]) => readonly Project[]
}

/** The ways into the workspaces: their names, with what waits there, and with the projects that were open last. */
export const Workspaces: FC<WorkspacesProps> = ({
  size,
  workspaces,
  now,
  recentFirst,
  onEnter,
  onEnterNewWindow,
  onSettings,
  onCreate
}) => {
  /** The workspace whose menu is open, and where. */
  const [menu, setMenu] = useState<{ readonly id: string; readonly at: { readonly x: number; readonly y: number } }>()
  const ofMenu = workspaces.find(({ id }) => id === menu?.id)
  const all = workspaces.map((workspace) => {
    /** With ⌘ it opens in a new window, as in the search. */
    const onPress = ({ metaKey, ctrlKey }: PressEvent) => onEnter(workspace.id, metaKey || ctrlKey)
    return (
      <li key={workspace.id} data-id={workspace.id}>
        {size !== 'large' ? (
          <WorkspaceRow workspace={workspace} now={now} onPress={onPress} />
        ) : (
          <WorkspaceCard workspace={workspace} now={now} recentFirst={recentFirst} onPress={onPress} />
        )}
      </li>
    )
  })
  return (
    <div
      onContextMenu={(event) => {
        const id = (event.target as Element).closest('li')?.dataset.id
        if (id) {
          event.preventDefault()
          setMenu({ id, at: { x: event.clientX, y: event.clientY } })
        }
      }}
    >
      {size !== 'large' ? (
        <div data-size={size} className={cards.card}>
          <ul aria-label="Workspaces" className={`${cards.list} ${own.list}`}>
            {all}
            <li className={own.last}>
              <Create name="New workspace" isRow onPress={onCreate} />
            </li>
          </ul>
        </div>
      ) : (
        <ul aria-label="Workspaces" className={cards.starts}>
          {all}
          <li>
            <Create name="New workspace" className={own.create} onPress={onCreate} />
          </li>
        </ul>
      )}
      {menu && ofMenu && (
        <ContextMenu label={`Actions for ${ofMenu.name}`} at={menu.at} onClose={() => setMenu(undefined)}>
          <MenuItem icon={<Icon name="open" />} name="Open in new window" onAction={() => onEnterNewWindow(menu.id)} />
          <MenuItem icon={<Icon name="gear" />} name="Settings…" onAction={() => onSettings(menu.id)} />
        </ContextMenu>
      )}
    </div>
  )
}
