import { createRef, useLayoutEffect, useRef, useState } from 'react'

import type { Stop } from './history'

/** How long a page may take until it is as high as it was, in milliseconds. */
const PATIENCE = 1500

const keyOf = ({ projectId, itemId }: Stop) => `${projectId} ${itemId}`

/**
 * Scrolls to where a person was in what was just drawn: at once, so that they never see it move, and again while it is too
 * low for that. Whoever scrolls it meanwhile goes before. Gives what ends it early, and nothing once it is there.
 */
const scrollBack = (box: HTMLElement, top: number, onEnd: () => void) => {
  const end = performance.now() + PATIENCE
  let reached = 0
  /** Whether it is there, or was tried for long enough. */
  const scroll = () => {
    box.scrollTop = top
    reached = box.scrollTop
    return Math.abs(reached - top) < 2 || performance.now() > end
  }
  if (scroll()) {
    return
  }

  const listening = new AbortController()
  const stop = () => {
    cancelAnimationFrame(frame)
    listening.abort()
    onEnd()
  }
  // What is in the page is read first, so it can be too low yet, and lower than it was.
  let frame = requestAnimationFrame(function goOn() {
    const lowest = Math.min(reached, box.scrollHeight - box.clientHeight)
    const isMoved = box.scrollTop > reached + 1 || box.scrollTop < lowest - 1
    if (isMoved || scroll()) {
      stop()
    } else {
      frame = requestAnimationFrame(goOn)
    }
  })
  const options = { capture: true, passive: true, signal: listening.signal }
  for (const act of ['wheel', 'pointerdown', 'keydown']) {
    box.addEventListener(act, stop, options)
  }
  return stop
}

/** How far each place was scrolled, for a person who comes back to it. `here` is what each side has, and `at` the side in use. */
export const useKeptScroll = (here: readonly Stop[], at: 0 | 1) => {
  const tops = useRef(new Map<string, number>())
  // One pair for as long as the window is there, which goes to both sides.
  // eslint-disable-next-line @eslint-react/no-create-ref
  const [contentRefs] = useState(() => [createRef<HTMLDivElement>(), createRef<HTMLDivElement>()] as const)
  const stop = useRef<() => void>(undefined)
  /** Where the person goes back to with the next change of what is on screen. */
  const asked = useRef<readonly [Stop, 0 | 1]>(undefined)

  const comeTo = (place: Stop, side: 0 | 1) => {
    stop.current?.()
    const box = contentRefs[side].current ?? contentRefs[0].current
    const top = tops.current.get(keyOf(place)) ?? 0
    if (box) {
      stop.current = scrollBack(box, top, () => (stop.current = undefined))
    }
  }

  // What goes from one side to the other, or is on both, is at the same place there.
  const now = here.map(keyOf)
  const before = useRef(now)
  useLayoutEffect(() => {
    const last = before.current
    before.current = now
    const side = now.findIndex((key, side) => key !== last[side] && here[side].itemId && last.includes(key))
    const back = asked.current
    asked.current = undefined
    if (side >= 0) {
      comeTo(here[side], side as 0 | 1)
    } else if (back) {
      comeTo(...back)
    }
  })

  return {
    /** The elements that scroll, one of each side. */
    contentRefs,

    /** Keeps how far the page is scrolled, before the person leaves it. */
    keepScroll: () => {
      // One that they came back to and that is not drawn yet is still as they left it.
      if (stop.current) {
        return
      }
      here.forEach((_, side) => {
        const top = contentRefs[side].current?.scrollTop
        // Of what is on both sides, the one in use says it.
        if (top !== undefined && (side === at || now[side] !== now[at])) {
          tops.current.set(now[side], top)
        }
      })
    },

    /** Scrolls to where the person was in a place, once the change that follows leads there. */
    comeBackTo: (place: Stop, side: 0 | 1) => {
      asked.current = [place, side]
    }
  }
}
