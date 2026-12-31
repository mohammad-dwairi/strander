import { useCallback, useState } from 'react'

import type { IconName } from '@components/controls'
import type { LivePart } from '@components/links'
import type { DrawnDiagram } from '../node-views'
import type { DrawnTable } from '../table'

/** What the page draws in a place of the text: Markdown, a live part, an icon, a table or a diagram. */
export type Drawing = string | LivePart | { readonly icon: IconName } | DrawnTable | DrawnDiagram

/** Draws something in a place of the text, or nothing there any more. */
export type Draw = (place: HTMLElement, drawing?: Drawing) => void

const keys = new WeakMap<HTMLElement, string>()
let last = 0

/** The key of a place, which stays its own when one before it goes: what is drawn in the others is not made anew. */
export const keyOf = (place: HTMLElement) => {
  const key = keys.get(place) ?? `${(last += 1)}`
  keys.set(place, key)
  return key
}

/** What is drawn in the places that the editor leaves to the page. */
export const useDrawings = () => {
  const [drawings, setDrawings] = useState<ReadonlyMap<HTMLElement, Drawing>>(new Map())
  const draw = useCallback<Draw>(
    (place, drawing) =>
      setDrawings((before) => {
        // Such as each block of code that is no diagram, at every key.
        if (drawing === undefined && !before.has(place)) {
          return before
        }
        const next = new Map(before)
        if (drawing === undefined) {
          next.delete(place)
        } else {
          next.set(place, drawing)
        }
        return next
      }),
    []
  )
  return { drawings, draw }
}
