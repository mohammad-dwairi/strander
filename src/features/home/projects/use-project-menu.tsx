import { type MouseEvent, useState } from 'react'

import { ContextMenu, Icon, MenuItem } from '@components/controls'
import type { Project } from '@ipc/types/project'

/** The menu of a project in a list, which the right button opens on it. */
export const useProjectMenu = (projects: readonly Project[], onOpenWindow: (id: string) => void) => {
  /** The project whose menu is open, and where. */
  const [open, setOpen] = useState<{
    readonly id: string
    readonly at: { readonly x: number; readonly y: number }
  }>()
  const project = projects.find(({ id }) => id === open?.id)
  return {
    onContextMenu: (event: MouseEvent) => {
      const row = (event.target as Element).closest<HTMLElement>('[role=option]')
      const id = row?.dataset.key
      if (!id) {
        return
      }
      event.preventDefault()
      setOpen({ id, at: { x: event.clientX, y: event.clientY } })
    },
    menu: open && project && (
      <ContextMenu label={`Actions for ${project.details.name}`} at={open.at} onClose={() => setOpen(undefined)}>
        <MenuItem icon={<Icon name="open" />} name="Open in new window" onAction={() => onOpenWindow(open.id)} />
      </ContextMenu>
    )
  }
}
