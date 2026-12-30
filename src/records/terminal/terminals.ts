import { v7 as newId } from 'uuid'

import { moved } from '@components/controls'
import { createListeners } from '@components/listeners'
import { createScreen } from '@components/terminal'
import type { CommandError } from '@ipc/types/command-error'
import type { TerminalStart } from '@ipc/types/terminal-start'
import { watchAdding } from './adding'
import { connect } from './connect'
import { freeName } from './free-name'
import { closeTerminal } from './queries'
import type { Start, Terminals, TerminalsState } from './terminals-state'

export const createTerminals = (): Terminals => {
  const { subscribe, tell } = createListeners()
  let state: TerminalsState = { isShown: false, list: [], byUse: [], added: [] }
  /** What had the focus before the terminals. */
  let before: Element | null = null
  let start: Start | undefined

  const set = (change: Partial<TerminalsState>) => {
    const next = { ...state, ...change }
    const { currentId, list } = next
    const before = state.byUse.filter((id) => id !== currentId && list.some((one) => one.id === id))
    state = { ...next, byUse: currentId ? [currentId, ...before] : before }
    tell()
  }
  const isOpen = (id: string) => state.list.some((one) => one.id === id)
  const current = () => state.list.find(({ id }) => id === state.currentId)
  const hasFocus = () => current()?.screen.hasFocus() ?? false

  /** Takes one out of the list. Its neighbour takes its place, and the focus when it is to go on in the terminals. */
  const drop = (id: string, keepsFocus: boolean, error?: CommandError) => {
    const at = state.list.findIndex((one) => one.id === id)
    if (at < 0) {
      return
    }
    const list = state.list.filter((one) => one.id !== id)
    const next = id === state.currentId ? (list[at] ?? list.at(-1)) : list.find((one) => one.id === state.currentId)
    const { screen } = state.list[at]
    if (keepsFocus && next) {
      next.screen.focus()
    }
    if (keepsFocus && !next && !error) {
      giveBack()
    }
    set({
      list,
      currentId: next?.id,
      error,
      isShown: state.isShown && (list.length > 0 || error !== undefined)
    })
    screen.dispose()
  }

  const giveBack = () => {
    if (before instanceof HTMLElement && before.isConnected) {
      before.focus()
    }
    before = null
  }

  const openIn = (begin: TerminalStart, called: string, onBytes?: (bytes: Uint8Array) => void) => {
    const id = newId()
    const screen = createScreen(
      connect(id, begin, {
        onBytes: (bytes) => {
          onBytes?.(bytes)
          return screen.write(bytes)
        },
        onEnd: (error) => drop(id, id === state.currentId && screen.hasFocus(), error),
        isOpen: () => isOpen(id)
      })
    )
    screen.focus()
    const name = freeName(called, state.list)
    set({
      isShown: true,
      list: [...state.list, { id, name, screen }],
      currentId: id,
      error: undefined
    })
  }

  const open = () =>
    start ? openIn({ in: 'codebase', codebase: start.codebase }, start.name) : openIn({ in: 'home' }, 'Local')

  /** Nothing that the page holds is typed: the core knows the command. */
  const addTo: Terminals['addTo'] = (app, name) => {
    if (!hasFocus()) {
      before = document.activeElement
    }
    const isAdded = watchAdding()
    openIn({ in: 'adding', app }, `Add to ${name}`, (bytes) => {
      if (!state.added.includes(app) && isAdded(bytes)) {
        set({ added: [...state.added, app] })
      }
    })
  }

  const show = () => {
    if (!hasFocus()) {
      before = document.activeElement
    }
    const shown = current()
    if (!shown) {
      return open()
    }
    shown.screen.focus()
    set({ isShown: true })
  }

  return {
    state: () => state,
    subscribe,
    show,
    goTo: (id) => {
      if (isOpen(id)) {
        set({ currentId: id })
        show()
      }
    },
    hide: () => {
      if (hasFocus()) {
        giveBack()
      }
      set({ isShown: false, error: undefined })
    },
    hasFocus,
    open,
    addTo,
    startIn: (next) => {
      start = next
    },
    select: (id) => {
      state.list.find((one) => one.id === id)?.screen.focus()
      set({ currentId: id })
    },
    rename: (id, name) => {
      set({
        list: state.list.map((one) => (one.id === id ? { ...one, name } : one))
      })
    },
    move: (id, beforeId) => {
      const ids = moved(
        state.list.map((one) => one.id),
        id,
        beforeId
      )
      set({
        list: ids.map((id) => state.list.find((one) => one.id === id)!)
      })
    },
    close: (id) => {
      drop(id, true)
      void closeTerminal(id)
    }
  }
}
