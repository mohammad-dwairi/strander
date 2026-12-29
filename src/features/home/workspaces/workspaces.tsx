import { type FC, useState } from 'react'
import { Button } from 'react-aria-components'

import { ContextMenu, Icon, IconButton, MenuItem } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import { Mark } from '@records/project'
import styles from '../home.module.css'
import own from './workspaces.module.css'

/** What a person can do with the workspaces from Home. */
export interface WorkspaceActions {
  /** Asks in which window it opens. */
  readonly onEnter: (id: string) => void
  readonly onEnterNewWindow: (id: string) => void
  readonly onRename: (id: string) => void
  readonly onCreate: () => void
}

interface WorkspacesProps extends WorkspaceActions {
  /** All of them but Home. */
  readonly workspaces: readonly Workspace[]
}

/** The ways into the workspaces. */
export const Workspaces: FC<WorkspacesProps> = ({ workspaces, onEnter, onEnterNewWindow, onRename, onCreate }) => {
  /** The workspace whose menu is open, and where. */
  const [menu, setMenu] = useState<{ readonly id: string; readonly at: { readonly x: number; readonly y: number } }>()
  const ofMenu = workspaces.find(({ id }) => id === menu?.id)
  return (
    <section
      aria-label="Workspaces"
      className={styles.section}
      onContextMenu={(event) => {
        const id = (event.target as Element).closest('li')?.dataset.id
        if (id) {
          event.preventDefault()
          setMenu({ id, at: { x: event.clientX, y: event.clientY } })
        }
      }}
    >
      <header className={own.header}>
        <h2 className={styles.label}>Workspaces</h2>
        <IconButton icon="plus" label="New workspace" onPress={onCreate} />
      </header>
      {workspaces.length > 0 && (
        <ul className={own.cards}>
          {workspaces.map(({ id, name }) => (
            <li key={id} data-id={id}>
              <Button className={own.card} onPress={() => onEnter(id)}>
                <Mark name={name} size="large" />
                <span className={own.name}>{name}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {menu && ofMenu && (
        <ContextMenu label={`Actions for ${ofMenu.name}`} at={menu.at} onClose={() => setMenu(undefined)}>
          <MenuItem icon={<Icon name="open" />} name="Open in new window" onAction={() => onEnterNewWindow(menu.id)} />
          <MenuItem icon={<Icon name="pencil" />} name="Rename…" onAction={() => onRename(menu.id)} />
        </ContextMenu>
      )}
    </section>
  )
}
