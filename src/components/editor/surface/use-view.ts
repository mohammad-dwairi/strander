import { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import { pluginsFor } from '../plugins'
import { open, type Opened } from '../text'
import { createView } from './create-view'
import { focusAt } from './focus-at'
import type { SurfaceProps } from './surface-props'
import { useDrawings } from './use-drawings'

/** The editor of a text, what is written in it by now, and what the page draws in it. `mount` goes on its place. */
export const useView = (
  {
    label,
    text,
    syntax,
    turn,
    isAwaiting,
    onChange,
    onAnew,
    level,
    placeholder,
    maxLength,
    keepsLines = false,
    hasScreens = false,
    isInCard = false,
    startsAt,
    autoFocus = false
  }: SurfaceProps,
  hasLive: boolean
) => {
  const [{ opened, state: first }] = useState(() => {
    const read = { keepsLines, hasLive }
    const opened = open(text, syntax, read)
    const plugins = pluginsFor({ ...read, level, hasScreens, placeholder })
    return { opened, state: EditorState.create({ doc: opened.doc, plugins }) }
  })
  const [hadFocus] = useState(autoFocus)
  const [start] = useState(isInCard ? 'end' : startsAt)
  const [view, setView] = useState<EditorView>()
  const [state, setState] = useState(first)
  const [isFull, setFull] = useState(false)
  const { drawings, draw } = useDrawings()
  const asked = useRef({ onChange, maxLength, isAwaiting })
  useLayoutEffect(() => {
    asked.current = { onChange, maxLength, isAwaiting }
  })
  /** Puts what was read of another text into the view. */
  const take = useRef<(next: Opened) => void>(undefined)
  const taken = useRef(turn)
  const come = useEffectEvent(() => {
    const next = open(text, syntax, { keepsLines, hasLive })
    // What is drawn of the other blocks can name these addresses.
    if (next.definitions !== opened.definitions) {
      onAnew()
    } else {
      take.current?.(next)
    }
  })
  useLayoutEffect(() => {
    if (taken.current === turn) {
      return
    }
    taken.current = turn
    come()
  }, [turn])

  const mount = useCallback(
    (host: HTMLDivElement) => {
      const created = createView(host, {
        first,
        opened,
        label,
        level,
        draw,
        asked: () => asked.current,
        onState: setState,
        onFull: setFull
      })
      take.current = created.take
      setView(created.view)
      // In the next frame, after a dialog that closes has given the focus back to what opened it.
      const frame = requestAnimationFrame(() => {
        if (hadFocus) {
          focusAt(created.view, start)
        }
      })
      return () => {
        cancelAnimationFrame(frame)
        take.current = undefined
        setView(undefined)
        created.view.destroy()
      }
    },
    [first, hadFocus, start, label, level, opened, draw]
  )
  return { mount, view, state, isFull, drawings }
}
