import { type KeyboardEvent, type MouseEvent, useState } from 'react'

import { belowRow, rowOf } from '@components/lists'
import type { Folder } from '@ipc/types/folder'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { ContentsActions } from './contents-actions'
import { type MenuTarget, targetOf } from './menu-target'
import { taskOf } from './task-of'

/** A menu that is open, and the row it is about. */
interface OpenMenu {
  readonly id?: string
  /** Whether it has only what can be created in the folder. */
  readonly isNew?: boolean
  readonly at: { readonly x: number; readonly y: number }
}

/** The menu of a row, and the keys that do the same as it. */
export const useRowMenu = (
  folders: readonly Folder[],
  items: readonly ItemSummary[],
  { onTask, onItem }: ContentsActions
) => {
  const [menu, setMenu] = useState<OpenMenu>()
  /** Does with a row what a key says, and tells whether there was something to do. */
  const act = (task: ReturnType<typeof taskOf>, target: MenuTarget) => {
    if (!task || task === 'menu' || typeof target === 'string') {
      return false
    }
    if ('item' in target) {
      if (task === 'present' && target.item.kind !== 'document') {
        return false
      }
      onItem(task, target.item)
      return true
    }
    if (task === 'present') {
      return false
    }
    if (task === 'rename' || task === 'delete') {
      onTask({ do: task, id: target.folder.id })
    }
    return true
  }
  return {
    /** The menu that is open, with what it is about. */
    menu,
    target: menu && targetOf(menu.id, folders, items),
    openMenu: (id: string, button: Element, isNew = false) => {
      const { left, bottom } = button.getBoundingClientRect()
      setMenu({ id, isNew, at: { x: left, y: bottom } })
    },
    closeMenu: () => setMenu(undefined),
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault()
      const row = rowOf(event.target)
      if (row === undefined || targetOf(row.id, folders, items)) {
        row?.element.focus({ preventScroll: true })
        setMenu({ id: row?.id, at: { x: event.clientX, y: event.clientY } })
      }
    },
    onKeyDown: (event: KeyboardEvent) => {
      const row = rowOf(event.target)
      const target = row && targetOf(row.id, folders, items)
      if (!row || !target) {
        return
      }
      const task = taskOf(event)
      if (task === 'menu') {
        setMenu({ id: row.id, at: belowRow(row.element) })
      } else if (!act(task, target)) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
    }
  }
}
