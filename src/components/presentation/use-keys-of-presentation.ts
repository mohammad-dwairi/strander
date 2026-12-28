import { useEffect, useEffectEvent } from 'react'

import type { Tool } from './controls'

export interface KeysOfPresentation {
  readonly at: number
  readonly count: number
  readonly goTo: (to: number) => void
  /** Scrolls by a part of the height, and on to the next screen where there is no more of this one. */
  readonly move: (by: number, isHeld: boolean) => void
  readonly toggle: (tool: Tool) => void
  readonly clear: () => void
  readonly undo: () => void
}

/** How much of its height a screen scrolls at once, so that the last lines are still there. */
const PAGE = 0.85

const LINE = 0.15

/** What a key alone does, or nothing for one that has no task here. */
const actionOf = (
  { key, code, shiftKey, repeat }: KeyboardEvent,
  { at, count, goTo, move, toggle, clear }: KeysOfPresentation
): (() => void) | undefined => {
  switch (key) {
    case 'ArrowRight':
      return () => goTo(at + 1)
    case 'ArrowLeft':
      return () => goTo(at - 1)
    case ' ':
      return () => move(shiftKey ? -PAGE : PAGE, repeat)
    // What a remote control for presentations sends.
    case 'PageDown':
      return () => move(PAGE, repeat)
    case 'PageUp':
      return () => move(-PAGE, repeat)
    case 'ArrowDown':
      return () => move(LINE, repeat)
    case 'ArrowUp':
      return () => move(-LINE, repeat)
    case 'Home':
      return () => goTo(0)
    case 'End':
      return () => goTo(count - 1)
  }
  if (repeat) {
    return undefined
  }
  // The place of the key, for a keyboard that types other letters.
  switch (/^[a-z]$/i.test(key) ? key.toLowerCase() : code) {
    case 'p':
    case 'KeyP':
      return () => toggle('point')
    case 'd':
    case 'KeyD':
      return () => toggle('draw')
    case 'c':
    case 'KeyC':
      return clear
  }
  return undefined
}

/** The keys that lead through a presentation. */
export const useKeysOfPresentation = (keys: KeysOfPresentation) => {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const { key, shiftKey, target } = event
    if (event.altKey) {
      return
    }
    if (event.metaKey || event.ctrlKey) {
      if (key.toLowerCase() === 'z' && !shiftKey) {
        event.preventDefault()
        keys.undo()
      }
      return
    }
    const isOnButton = target instanceof Element && target.closest('button')
    if (isOnButton && (key === ' ' || key === 'Enter')) {
      return
    }
    const action = actionOf(event, keys)
    if (action) {
      action()
      event.preventDefault()
    }
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])
}
