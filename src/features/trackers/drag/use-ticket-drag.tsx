import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Place } from '@components/motion'
import { track } from '@components/pointer'
import { DragOver } from './drag-over'
import { createShownDrag } from './shown-drag'

export interface TicketDragOptions {
  /** Whether a drop there would change anything. Where it would not, none is offered. */
  readonly canDrop: (id: string, targetId: string, at: number) => boolean
  /** Puts a ticket into a target, with `at` others before it. `from` is where the pointer let it go. */
  readonly onDrop: (id: string, targetId: string, at: number, from: Place) => void
  /** Draws the ticket that is dragged. Without it, its name goes with the pointer. */
  readonly drawn?: (id: string) => ReactNode
}

/** How near to an edge of what scrolls the pointer moves it, and how far at each frame, in pixels. */
const EDGE = 44

const SCROLL = 12

/**
 * Drags a ticket with the pointer between the elements with a `data-target`. It is on screen alone until it is let go.
 * The events are those of the pointer and not of the browser's drag and drop, which the window refuses.
 */
export const useTicketDrag = (options: TicketDragOptions) => {
  // Not a state of the view: the pointer moves many times a second, and only what is drawn over the page follows it.
  const [shown] = useState(createShownDrag)
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })
  const giveUp = useRef<() => void>(undefined)
  useEffect(() => () => giveUp.current?.(), [])
  /** Whether the press that ends now was a drag, so that it opens nothing. */
  const wasDrag = useRef(false)

  const onPointerDown = (down: PointerEvent<HTMLElement>, id: string, name: string) => {
    wasDrag.current = false
    if (down.button !== 0) {
      return
    }
    const card = down.currentTarget
    const scroller = card.closest<HTMLElement>('[data-scroller]')
    const { left, top, width } = card.getBoundingClientRect()
    const grab = { x: down.clientX - left, y: down.clientY - top, width }
    let at: { x: number; y: number } | undefined
    let place: { targetId: string; at: number } | undefined

    const show = () => {
      if (!at) {
        return
      }
      const found = placeAt(at, id, scroller)
      const isOffered = found && latest.current.canDrop(id, found.targetId, found.at)
      place = isOffered ? found : undefined
      shown.set({ id, name, grab, ...at, ...(isOffered && found) })
    }
    const scroll = () => {
      if (!at) {
        return
      }
      if (scroller && scrollNear(scroller, at)) {
        show()
      }
      requestAnimationFrame(scroll)
    }
    const end = () => {
      at = undefined
      giveUp.current = undefined
      delete card.dataset.dragged
      shown.set(undefined)
    }
    giveUp.current = end
    track(down, {
      onMove: ({ clientX: x, clientY: y }) => {
        const isFirst = !at
        at = { x, y }
        if (isFirst) {
          wasDrag.current = true
          card.dataset.dragged = ''
          requestAnimationFrame(scroll)
        }
        show()
      },
      onDrop: () => {
        if (place) {
          latest.current.onDrop(id, place.targetId, place.at, { left: at!.x - grab.x, top: at!.y - grab.y })
        }
      },
      onEnd: end
    })
  }

  const over: ReactNode = <DragOver shown={shown} drawn={options.drawn} />

  return {
    onPointerDown,
    /** Whether a click is the end of a drag, and means nothing. */
    isEndOfDrag: () => wasDrag.current,
    /** What is drawn over the page while something is dragged. */
    over
  }
}

/** The target under the pointer, how many of its tickets stand before the pointer, and what shows both. */
const placeAt = ({ x, y }: { readonly x: number; readonly y: number }, id: string, scroller: HTMLElement | null) => {
  const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-target]')
  if (!target) {
    return undefined
  }
  const others = [...target.querySelectorAll<HTMLElement>('[data-ticket-id]')].filter(
    ({ dataset }) => dataset.ticketId !== id
  )
  const boxes = others.map((other) => other.getBoundingClientRect())
  const first = boxes.findIndex(({ top, height }) => y < top + height / 2)
  const at = first < 0 ? boxes.length : first
  const box = target.getBoundingClientRect()
  const around = scroller?.getBoundingClientRect() ?? box
  const top = Math.max(box.top, around.top)
  const left = Math.max(box.left, around.left)
  const beside = boxes[at]
  const above = boxes[at - 1]
  return {
    targetId: target.dataset.target!,
    at,
    target: {
      left,
      top,
      width: Math.min(box.right, around.right) - left,
      height: Math.min(box.bottom, around.bottom) - top
    },
    line:
      beside || above
        ? {
            left: (beside ?? above).left,
            width: (beside ?? above).width,
            top: beside ? (above ? (above.bottom + beside.top) / 2 : beside.top - 3) : above.bottom + 3
          }
        : undefined
  }
}

/** Scrolls towards the edge that the pointer is at, and says whether there was anything to scroll. */
const scrollNear = (scroller: HTMLElement, { x, y }: { readonly x: number; readonly y: number }) => {
  const { left, right, top, bottom } = scroller.getBoundingClientRect()
  const { scrollLeft, scrollTop } = scroller
  if (y < top + EDGE) {
    scroller.scrollTop -= SCROLL
  } else if (y > bottom - EDGE) {
    scroller.scrollTop += SCROLL
  }
  if (x < left + EDGE) {
    scroller.scrollLeft -= SCROLL
  } else if (x > right - EDGE) {
    scroller.scrollLeft += SCROLL
  }
  return scroller.scrollLeft !== scrollLeft || scroller.scrollTop !== scrollTop
}
