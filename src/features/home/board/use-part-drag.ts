import { type PointerEvent, type RefObject, useEffect, useLayoutEffect, useRef } from 'react'

import { scrollNear, track } from '@components/pointer'
import { scrollerOf } from '@components/scroller'
import { alwaysStays, MOST_IN_ROW, moveTo, type PageLayout, type PartId, spotOf, takeOff } from '@records/workspace'
import { type Box, type Point, targetAt } from './spot'
import type { Arranged, Target } from './use-arranged'

/** The widest that a part is while the pointer holds it, so that a large one covers less of the others. */
const WIDEST = 380

/** How near to the top or the bottom of the page the pointer scrolls it, and how far at each frame. */
const EDGE = { near: 60, step: 9 }

/** The farthest below its top that the pointer holds a part. */
const LOWEST = 200

const isOver = (tray: HTMLElement | null, { x, y }: Point) => {
  const box = tray?.getBoundingClientRect()
  // Whoever goes past it to the edge of the window means it too.
  return box !== undefined && x >= box.left && x <= box.right && y >= box.top
}

/** Where a part would go from a point of the window, unless it would stay where it is. */
const targetOn = (board: HTMLElement, layout: PageLayout, id: PartId, { x, y }: Point): Target | undefined => {
  const { left, top } = board.getBoundingClientRect()
  const { columnGap, rowGap } = getComputedStyle(board)
  const boxOf = (part: PartId): Box => {
    const box = board.querySelector(`:scope > [data-part="${part}"]`)!.getBoundingClientRect()
    return { left: box.left - left, top: box.top - top, width: box.width, height: box.height }
  }
  const gaps = { row: parseFloat(rowGap) || 0, column: parseFloat(columnGap) || 0 }
  const target = targetAt(id, layout.rows, boxOf, gaps, { x: x - left, y: y - top }, MOST_IN_ROW)
  const next = moveTo(layout, id, target.spot)
  return next !== layout ? { ...target, sharing: next.rows[spotOf(next, id).row].length } : undefined
}

/**
 * Drags a part with the pointer to another place of the page, onto the bar, or from there back. A line shows where it goes, and
 * Escape leaves everything as it was. The events are those of the pointer and not of the browser's drag and drop, which the
 * window refuses.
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
    const grip = { x: (down.clientX - cell.left) / cell.width, y: (down.clientY - cell.top) / cell.height }
    const scroller = scrollerOf(board)
    let at: Point | undefined

    const liftedOne = () =>
      (isFromTray ? tray.current : board)?.querySelector<HTMLElement>(
        isFromTray ? `[data-chip="${id}"] > *` : `:scope > [data-part="${id}"] > *`
      )
    const show = () => {
      const lifted = liftedOne()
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
      if (!at) {
        return
      }
      const { layout, drag, showDrag } = latest.current
      const isOverTray = isOver(tray.current, at)
      const target = isOverTray ? undefined : targetOn(board, layout, id, at)
      const next = { id, target, isOverTray: isOverTray && !isFromTray }
      if (JSON.stringify(next) !== JSON.stringify(drag)) {
        showDrag(next)
      }
      show()
    }
    const scroll = () => {
      if (!at) {
        return
      }
      if (scroller && !isOver(tray.current, at) && scrollNear(scroller, { y: at.y }, EDGE)) {
        follow()
      }
      requestAnimationFrame(scroll)
    }
    const end = () => {
      liftedOne()?.style.removeProperty('transform')
      at = undefined
      hold.current = undefined
      giveUp.current = undefined
      latest.current.showDrag(undefined)
    }
    giveUp.current = end
    hold.current = show
    track(down, {
      onMove: ({ clientX: x, clientY: y }) => {
        if (!giveUp.current) {
          return
        }
        const isFirst = !at
        at = { x, y }
        follow()
        if (isFirst) {
          requestAnimationFrame(scroll)
        }
      },
      onDrop: () => {
        const { layout, drag, change } = latest.current
        if (drag?.target) {
          change(moveTo(layout, id, drag.target.spot))
        } else if (drag?.isOverTray && !alwaysStays(id)) {
          change(takeOff(layout, id))
        }
      },
      onEnd: () => giveUp.current?.()
    })
  }
}
