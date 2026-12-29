import { type FocusEvent, type RefObject, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

import { rowOf } from '@components/lists'
import type { Wanted } from './use-wanted'

export interface RowFocusOptions {
  readonly list: RefObject<HTMLElement | null>
  /** The ways of the rows from the top, or nothing until they are read. */
  readonly inSight?: readonly string[]
  readonly wanted: Wanted
  /** Whether a question is open over the window. */
  readonly isAsking: boolean
  readonly onSelect: (selected: ReadonlySet<string>) => void
}

/**
 * Keeps the focus in the rows. When the one with the focus is gone, what it became has it, or the one that stands there
 * now. So the keys go on.
 */
export const useRowFocus = ({ list, inSight, wanted, isAsking, onSelect }: RowFocusOptions) => {
  /** The row that has the focus, and which one it is from the top. */
  const focused = useRef<{ path: string; at: number }>(undefined)
  useEffect(() => {
    const before = focused.current
    // A question that is open has the focus, and gives it back when it closes.
    if (!before || !inSight || isAsking) {
      return
    }
    const at = inSight.indexOf(before.path)
    if (at >= 0) {
      return void (before.at = at)
    }
    const next = inSight.find((path) => path === wanted.path()) ?? inSight[Math.min(before.at, inSight.length - 1)]
    focused.current = undefined
    if (next === undefined) {
      return
    }
    const goOn = () => {
      const { activeElement, body } = document
      if (activeElement !== body && activeElement !== list.current) {
        return
      }
      flushSync(() => onSelect(new Set([next])))
      list.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(next)}"]`)?.focus()
    }
    // It gives the focus back in the next frame, so the row takes it after that.
    requestAnimationFrame(() => requestAnimationFrame(goOn))
  })
  return {
    onFocusCapture: ({ target }: FocusEvent) => {
      const path = rowOf(target)?.id
      if (path === undefined) {
        return
      }
      const at = inSight?.indexOf(path) ?? -1
      // A row that is about to go can get the focus back once more. It is known where that one stood.
      focused.current = { path, at: at < 0 ? (focused.current?.at ?? 0) : at }
    },
    onBlurCapture: ({ currentTarget, relatedTarget }: FocusEvent) => {
      // The list itself takes the focus when a row goes, and a menu and a dialog give it back. Another view keeps it.
      if (
        relatedTarget &&
        !currentTarget.contains(relatedTarget) &&
        !relatedTarget.closest('[role=dialog], [role=menu]')
      ) {
        focused.current = undefined
      }
    }
  }
}
