import { useEffect, useEffectEvent } from 'react'

import { type ActionId, actions, type Place } from './actions'
import { type Chord, chordOf, chordsOf, TWICE_SHIFT } from './chords'
import { listenForDoubleShift } from './double-shift'
import { actionOf } from './keymap'

/**
 * What the keys do that act everywhere. An action that is there without a function takes its keys and does nothing, such as
 * behind a dialog. One that is not there leaves them to whoever comes next, and so does a function that gives `false`.
 */
export type KeyActions = {
  readonly [Id in ActionId]?: (() => unknown) | undefined
}

export interface KeysOptions {
  /** Whether they act while a dialog has the focus. Behind one, nothing should happen that nobody sees. */
  readonly isInDialog?: boolean
  /** Whether they act only when nobody else does something for them. */
  readonly isLast?: boolean
}

interface Hearer {
  readonly actions: () => KeyActions
  readonly isInDialog: boolean
}

/** Who hears of the keys, the one that came last at the end, which is asked first. */
const hearers: Hearer[] = []

/** Who gets every chord in the place of what it does, while the person says which keys an action has. */
let recorder: ((chord: Chord) => void) | undefined

const claims = (target: EventTarget | null, chord: Chord) => {
  let element = target instanceof Element ? target : null
  for (; element; element = element.parentElement) {
    const places = element.getAttribute('data-keys')?.split(' ') ?? []
    if (places.some((place) => actionOf(place as Place, chord))) {
      return true
    }
  }
  return false
}

/** Does what a chord does everywhere, and says whether it did something, or is to do nothing. */
const act = (chord: Chord, target: EventTarget | null, isRepeat: boolean) => {
  const id = actionOf('everywhere', chord)
  if (!id) {
    return false
  }
  const isInDialog = target instanceof Element && target.closest('[role=dialog], [role=alertdialog]') !== null
  for (const hearer of [...hearers].reverse()) {
    const actionsNow = hearer.actions()
    if (!(id in actionsNow)) {
      continue
    }
    if (isInDialog && !hearer.isInDialog) {
      return true
    }
    if (isRepeat && !actions.get(id)!.repeats) {
      return true
    }
    if (actionsNow[id]?.() !== false) {
      return true
    }
  }
  return false
}

const onKeyDown = (event: KeyboardEvent) => {
  if (event.isComposing) {
    return
  }
  const take = () => {
    event.preventDefault()
    event.stopPropagation()
  }
  if (recorder) {
    take()
    const chord = chordOf(event)
    if (chord && !event.repeat) {
      recorder(chord)
    }
    return
  }
  for (const chord of chordsOf(event)) {
    // An editor, a list or a canvas does it itself.
    if (claims(event.target, chord)) {
      return
    }
    if (act(chord, event.target, event.repeat)) {
      return take()
    }
  }
}

const onDoubleShift = () => {
  if (recorder) {
    recorder(TWICE_SHIFT)
  } else {
    act(TWICE_SHIFT, document.activeElement, false)
  }
}

let stop: (() => void) | undefined

/** Before everything else in the window, because an editor of code and a terminal would take many keys. */
const start = () => {
  window.addEventListener('keydown', onKeyDown, { capture: true })
  const stopShift = listenForDoubleShift(onDoubleShift)
  return () => {
    window.removeEventListener('keydown', onKeyDown, { capture: true })
    stopShift()
  }
}

const listen = () => {
  if (hearers.length > 0 || recorder) {
    stop ??= start()
  } else {
    stop?.()
    stop = undefined
  }
}

/** Hears of the keys that act everywhere, as long as the view is there. */
export const useKeys = (keys: KeyActions, { isInDialog = false, isLast = false }: KeysOptions = {}) => {
  const now = useEffectEvent(() => keys)
  useEffect(() => {
    const hearer: Hearer = { actions: () => now(), isInDialog }
    if (isLast) {
      hearers.unshift(hearer)
    } else {
      hearers.push(hearer)
    }
    listen()
    return () => {
      hearers.splice(hearers.indexOf(hearer), 1)
      listen()
    }
  }, [isInDialog, isLast])
}

/** Gives every chord that is pressed to a function, and lets it do nothing else, until the function that it returns is called. */
export const recordChords = (onChord: (chord: Chord) => void) => {
  recorder = onChord
  listen()
  return () => {
    if (recorder === onChord) {
      recorder = undefined
    }
    listen()
  }
}
