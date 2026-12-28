import { useEffect } from 'react'

import { isWriting } from '../board-elements'
import type { BoardState } from '../state/use-board-state'
import { cursorIn, keepInSight } from './cursor'

/** Knows which keys are held or were pressed last, and keeps the cursor of a text in sight. */
export const useHeldKeys = ({ board, isSpace, isTabbing, isByKey, setSpaceHeld, setView }: BoardState) => {
  useEffect(() => {
    const element = board.current!
    const listening = new AbortController()
    const { signal } = listening
    const release = (event?: Event) => {
      if (event instanceof window.KeyboardEvent && event.key !== ' ') {
        return
      }
      isSpace.current = false
      setSpaceHeld(false)
    }
    const press = ({ key }: { readonly key?: string }) => {
      isTabbing.current = key === 'Tab'
      isByKey.current = key !== undefined
    }
    // Nothing scrolls the board, so it goes along itself when the keys lead the cursor out of sight.
    document.addEventListener(
      'selectionchange',
      () => {
        const cursor = isByKey.current && cursorIn(element)
        if (cursor) {
          setView((view) => keepInSight(view, cursor, element))
        }
      },
      { signal }
    )
    window.addEventListener('keydown', press, { signal, capture: true })
    window.addEventListener('pointerdown', () => press({}), { signal, capture: true })
    window.addEventListener('keyup', release, { signal })
    window.addEventListener('blur', release, { signal })
    // WebKit tells of a copy and a paste outside a text only when it is told here that somebody listens.
    for (const type of ['beforecopy', 'beforecut', 'beforepaste']) {
      element.addEventListener(
        type,
        (event) => {
          if (!isWriting(event.target!)) {
            event.preventDefault()
          }
        },
        { signal }
      )
    }
    return () => listening.abort()
  }, [board, isSpace, isTabbing, isByKey, setSpaceHeld, setView])
}
