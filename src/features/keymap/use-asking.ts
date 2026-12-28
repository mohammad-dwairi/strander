import { useEffect, useEffectEvent, useState } from 'react'

import { type ActionId, actions, addChord, type Chord, inTheWayOf, recordChords, refusalOf } from '@components/keymap'
import { noteOf } from './note-of'
import { addId, type Asking, FIND } from './row'

/** Asks for the keys of an action, or for those to look for, which `onFind` gets. */
export const useAsking = (onFind: (chord: Chord) => void) => {
  const [asking, setAsking] = useState<Asking>()
  const recordedId = asking?.isRecording ? asking.id : undefined

  const record = (id: Asking['id']) => setAsking({ id, isRecording: true })
  /** The focus goes back to the button that the keys were asked for with. */
  const end = (id: Asking['id'], note?: string) => {
    setAsking(note ? { id, isRecording: false, note } : undefined)
    document.getElementById(addId(id))?.focus()
  }
  const give = (id: ActionId, chord: Chord) => {
    const note = noteOf(id, chord)
    addChord(id, chord)
    end(id, note)
  }
  const onChord = useEffectEvent((chord: Chord) => {
    if (!recordedId) {
      return
    }
    if (chord === '⎋' || chord === '⇥') {
      return end(recordedId)
    }
    if (recordedId === FIND) {
      onFind(chord)
      return end(FIND)
    }
    const { isPlain, keys } = actions.get(recordedId)!
    const refusal = keys.includes(chord) ? undefined : refusalOf(chord, isPlain ?? false)
    if (refusal) {
      return setAsking({ id: recordedId, isRecording: true, refusal })
    }
    const by = inTheWayOf(recordedId, chord)
    if (by.length > 0) {
      return setAsking({
        id: recordedId,
        isRecording: false,
        taken: { chord, by }
      })
    }
    give(recordedId, chord)
  })
  useEffect(() => {
    if (!recordedId) {
      return
    }
    const stop = recordChords((chord) => onChord(chord))
    const leave = () => setAsking(undefined)
    // A press anywhere is something else that the person does. On its own button it starts anew.
    window.addEventListener('pointerdown', leave, { capture: true })
    window.addEventListener('blur', leave)
    return () => {
      stop()
      window.removeEventListener('pointerdown', leave, { capture: true })
      window.removeEventListener('blur', leave)
    }
  }, [recordedId])

  return { asking, recordedId, record, end, give, stop: () => setAsking(undefined) }
}
