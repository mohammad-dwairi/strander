import { type PointerEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

import { track } from '@features/canvas'
import { alwaysStays, moveTo, type PartId, putBack, takeOff } from '@records/workspace'
import { scrollerOf, scrollNear } from './scroll-near'
import { nearestSpot, type Rows } from './spot'
import type { Arranged } from './use-arranged'

/** The widest that a part is while the pointer holds it, so that a large one covers less of the others. */
const WIDEST = 380

/** Where the pointer holds a part that is taken from the bar, and the farthest below its top that it holds any. */
const FROM_TRAY = { x: 0.5, y: 0.1 }

const LOWEST = 200

/** The height of a small part that was not on the page yet. */
const NEW_HEIGHT = 210

const cellOf = (board: HTMLElement, id: PartId) => board.querySelector<HTMLElement>(`:scope > [data-part="${id}"]`)

const isOver = (tray: HTMLElement | null, { x, y }: { readonly x: number; readonly y: number }) => {
  const box = tray?.getBoundingClientRect()
  // Whoever goes past it to the edge of the window means it too.
  return box !== undefined && x >= box.left && x <= box.right && y >= box.top
}

/** The height that each part has by itself, and not by what stands beside it. */
const heightsOn = (board: HTMLElement) => {
  board.style.alignItems = 'start'
  const heights = new Map<string, number>()
  for (const cell of board.querySelectorAll<HTMLElement>(':scope > [data-part]')) {
    heights.set(cell.dataset.part!, cell.offsetHeight)
  }
  board.style.alignItems = ''
  return heights
}

const rowsOf = (board: HTMLElement): Rows => {
  const { gridTemplateColumns, columnGap, rowGap } = getComputedStyle(board)
  return {
    width: board.offsetWidth,
    columns: gridTemplateColumns.split(' ').length,
    columnGap: parseFloat(columnGap) || 0,
    rowGap: parseFloat(rowGap) || 0
  }
}

/**
 * Drags a part with the pointer to another place of the page, onto the bar, or from there back. The page already is as
 * a drop would leave it, and Escape brings back how it was. The events are those of the pointer and not of the
 * browser's drag and drop, which the window refuses.
 */
export const usePartDrag = (arranged: Arranged, tray: RefObject<HTMLElement | null>) => {
  const latest = useRef(arranged)
  /** Draws the held part at the pointer. It is no state of the page, which would be drawn again at each move. */
  const hold = useRef<() => void>(undefined)
  const giveUp = useRef<() => void>(undefined)
  useLayoutEffect(() => {
    latest.current = arranged
    hold.current?.()
  })
  useEffect(() => () => giveUp.current?.(), [])

  return (down: PointerEvent<HTMLElement>, id: PartId, isFromTray = false) => {
    const board = arranged.board.current
    if (down.button !== 0 || !board || giveUp.current) {
      return
    }
    const cell = down.currentTarget.getBoundingClientRect()
    const grip = isFromTray
      ? FROM_TRAY
      : { x: (down.clientX - cell.left) / cell.width, y: (down.clientY - cell.top) / cell.height }
    const scroller = scrollerOf(board)
    let at: { x: number; y: number } | undefined
    let heights: ReturnType<typeof heightsOn>

    const show = () => {
      const lifted = cellOf(board, id)?.firstElementChild as HTMLElement | null | undefined
      if (!at || !lifted) {
        return
      }
      const box = lifted.parentElement!.getBoundingClientRect()
      const x = grip.x * box.width
      const y = Math.min(grip.y * box.height, LOWEST)
      lifted.style.transformOrigin = `${x}px ${y}px`
      lifted.style.transform = `translate(${at.x - box.left - x}px, ${at.y - box.top - y}px) scale(${Math.min(1, WIDEST / box.width)})`
    }
    const follow = () => {
      const { drag, showDrag } = latest.current
      if (!at || !drag) {
        return
      }
      const isOverTray = isOver(tray.current, at)
      const { left, top } = board.getBoundingClientRect()
      const { parts } = drag.layout
      const now = parts.findIndex((part) => part.id === id)
      const spot = isOverTray
        ? now
        : nearestSpot(id, parts, (part) => heights.get(part) ?? NEW_HEIGHT, rowsOf(board), {
            x: at.x - left,
            y: at.y - top
          })
      if (spot !== now || isOverTray !== drag.isOverTray) {
        showDrag({ id, layout: spot === now ? drag.layout : moveTo(drag.layout, id, spot), isOverTray })
      }
      show()
    }
    const scroll = () => {
      if (!at) {
        return
      }
      if (scroller && !isOver(tray.current, at) && scrollNear(scroller, at.y)) {
        follow()
      }
      requestAnimationFrame(scroll)
    }
    const end = () => {
      const lifted = cellOf(board, id)?.firstElementChild as HTMLElement | null | undefined
      lifted?.style.removeProperty('transform')
      at = undefined
      hold.current = undefined
      giveUp.current = undefined
      latest.current.showDrag(undefined)
    }
    giveUp.current = end
    hold.current = show
    track(down, {
      onMove: ({ clientX: x, clientY: y }) => {
        if (!giveUp.current || (!at && isFromTray && isOver(tray.current, { x, y }))) {
          return
        }
        const isFirst = !at
        at = { x, y }
        if (isFirst) {
          const { layout, showDrag } = latest.current
          heights = heightsOn(board)
          showDrag({ id, layout: isFromTray ? putBack(layout, id) : layout, isOverTray: false })
          requestAnimationFrame(scroll)
        } else {
          follow()
        }
      },
      onDrop: () => {
        const { drag, change } = latest.current
        // What always stays goes back to where it was, and so does what came from the bar.
        if (!drag || (drag.isOverTray && (isFromTray || alwaysStays(id)))) {
          return
        }
        change(drag.isOverTray ? takeOff(drag.layout, id) : drag.layout)
      },
      onEnd: () => giveUp.current?.()
    })
  }
}
