import type { EditorView } from 'prosemirror-view'
import { type RefObject, useLayoutEffect } from 'react'

/** The room between the line and what hangs at it, and to the edges of the window, in pixels. */
const GAP = 8

/**
 * Keeps an element at the line of a place in the text, also while the page is scrolled and what is above the line gets higher
 * or lower. It opens to the side with more room, and stays on that side: one that gets shorter as the person types would jump.
 */
export const useUnderLine = (element: RefObject<HTMLElement | null>, view: EditorView, at: number, height: number) => {
  useLayoutEffect(() => {
    const shown = element.current!
    const lineOf = () => view.coordsAtPos(Math.min(at, view.state.doc.content.size))
    const first = lineOf()
    const below = window.innerHeight - first.bottom
    const isAbove = below < height + 2 * GAP && below < first.top
    const place = () => {
      const { left, top, bottom } = lineOf()
      const room = isAbove ? top : window.innerHeight - bottom
      Object.assign(shown.style, {
        left: `${Math.max(GAP, Math.min(left, window.innerWidth - shown.offsetWidth - GAP))}px`,
        maxHeight: `${Math.max(0, Math.min(height, room - 2 * GAP))}px`,
        [isAbove ? 'bottom' : 'top']: `${isAbove ? window.innerHeight - top + GAP : bottom + GAP}px`
      })
    }
    place()
    // A box above the text moves it without a scroll, and makes something around the text higher.
    const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place)
    for (let around: HTMLElement | null = view.dom; around; around = around.parentElement) {
      sizes?.observe(around)
    }
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      sizes?.disconnect()
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [element, view, at, height])
}
