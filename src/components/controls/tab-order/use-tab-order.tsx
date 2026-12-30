import { type KeyboardEvent, type MouseEvent, type PointerEvent, useLayoutEffect, useRef, useState } from 'react'

import { actionIn } from '@components/keymap'
import { namedIn, useGlide } from '@components/motion'
import { DragPreview } from './drag-preview'
import type { Point } from './follow-pointer'
import { TabMenu } from './tab-menu'
import type { TabOrderProps } from './tab-order'
import styles from './tab-order.module.css'
import { useTabDrag } from './use-tab-drag'

interface OpenMenu {
  readonly id: string
  readonly at: { readonly x: number; readonly y: number }
}

/**
 * The order of a row of tabs, which is the person's own: they drag a tab with the pointer, move it with the keys, or
 * with its menu, which the right button and ⇧F10 open. Each tab is one element that takes the props of `tab`, and its
 * first button goes to it. `over` is drawn beside the tabs.
 */
export const useTabOrder = ({ tabs, onMove: move, menuStart, menuEnd, onMenu, dropAt, onKey }: TabOrderProps) => {
  const note = useGlide(() => namedIn(document, 'tab'))
  const onMove = (id: string, beforeId: string | null, at?: Point) => {
    const row = document.querySelector(`[data-tab="${CSS.escape(id)}"]`)
    note(at && row ? { name: id, at: { left: at.x, top: row.getBoundingClientRect().top } } : undefined)
    move(id, beforeId)
  }
  const { drag, startDrag } = useTabDrag({ tabs, onMove, dropAt })
  const [menu, setMenu] = useState<OpenMenu>()
  /** The button of a tab that was moved with the keys. The browser takes the focus from what it puts elsewhere. */
  const focused = useRef<HTMLElement>(undefined)
  useLayoutEffect(() => {
    focused.current?.focus()
    focused.current = undefined
  }, [tabs, move, dropAt])

  const openMenu = (menu: OpenMenu) => {
    onMenu?.()
    setMenu(menu)
  }
  const step = (id: string, by: 1 | -1) => {
    const at = tabs.findIndex((tab) => tab.id === id)
    const to = at + by
    if (at < 0 || to < 0 || to >= tabs.length) {
      return false
    }
    onMove(id, tabs[by < 0 ? to : to + 1]?.id ?? null)
    return true
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, id: string) => {
    const { key, shiftKey } = event
    const action = actionIn('tabs', event)
    if (key === 'ContextMenu' || (key === 'F10' && shiftKey)) {
      const { left, bottom } = event.currentTarget.getBoundingClientRect()
      openMenu({ id, at: { x: left, y: bottom } })
    } else if (action === 'moveLeft' || action === 'moveRight') {
      if (step(id, action === 'moveLeft' ? -1 : 1)) {
        focused.current = event.target as HTMLElement
      }
    } else if (!onKey?.(event, id)) {
      return
    }
    event.preventDefault()
  }

  const ofMenu = tabs.findIndex(({ id }) => id === menu?.id)
  const dragged = tabs.find(({ id }) => id === drag?.id)
  return {
    isMenuOpen: ofMenu >= 0,

    /** What makes an element the tab of an id. */
    tab: (id: string, className: string) => ({
      className: id === dragged?.id ? `${className} ${styles.dragged}` : className,
      'data-tab': id,
      'data-dragged': id === dragged?.id || undefined,
      'data-keys': 'tabs',
      'data-menu': id === tabs[ofMenu]?.id || undefined,
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, id),
      onContextMenu: (event: MouseEvent) => {
        event.preventDefault()
        openMenu({ id, at: { x: event.clientX, y: event.clientY } })
      },
      // The focus stays where it was, such as in a terminal, when the right button is pressed.
      onMouseDown: (event: MouseEvent) => {
        if (event.button === 2) {
          event.preventDefault()
        }
      },
      onPointerDownCapture: (event: PointerEvent<HTMLElement>) => {
        // On a Mac, a press with the Control key asks for the menu, and opens nothing.
        if (event.ctrlKey) {
          return event.stopPropagation()
        }
        const name = event.currentTarget.querySelector('button')
        if (event.button === 0 && name?.contains(event.target as Node)) {
          startDrag(id, event)
        }
      }
    }),

    over: (
      <>
        {drag && <DragPreview drag={drag} name={dragged?.name} />}
        {menu && ofMenu >= 0 && (
          <TabMenu
            name={tabs[ofMenu].name}
            at={menu.at}
            start={menuStart?.(menu.id)}
            end={menuEnd(menu.id)}
            isFirst={ofMenu === 0}
            isLast={ofMenu === tabs.length - 1}
            onStep={(by) => step(menu.id, by)}
            onClose={() => setMenu(undefined)}
          />
        )}
      </>
    )
  }
}
