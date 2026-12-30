import { useEffect } from 'react'

import { call } from '@ipc/commands'
import type { OpenNow } from '@ipc/types/open-now'
import { useAgents } from './use-agents'

/** Tells the core what this window has open while apps can connect, so that "this file" means the same to both. */
export const useNoteOpen = (open: OpenNow) => {
  const isOn = useAgents()?.isOn ?? false
  const said = JSON.stringify(open)
  useEffect(() => {
    if (!isOn) {
      return
    }
    // An app that asks is told what was open before, and nothing else is wrong. Which window the person is in the core knows.
    void call('note_open', JSON.parse(said) as OpenNow).catch(() => {})
  }, [isOn, said])
}
