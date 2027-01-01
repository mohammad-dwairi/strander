import { useEffect, useEffectEvent } from 'react'

import { codeTabAt, codeTabId } from '@records/codebase'
import { isUnsaved } from '@records/item'
import { fileIdOf, folderTabAt } from '@records/linked-folder'
import { isTyped, questionTabAt } from '@records/question'
import { isTicketUnsaved, trackerTabAt } from '@records/tracker'
import type { FrameState } from '../state'
import type { FrameModel } from './frame-model'

/** Whether an answer, which only the person decides, is typed in a tab. */
const isAnswered = ({ questionDrafts }: FrameState, id: string) => {
  const answer = questionDrafts.answers().get(questionTabAt(id) ?? '')
  return answer !== undefined && isTyped(answer.draft)
}

/** Whether something is typed in a tab that is not saved, or could not be. */
const isHeld = ({ writings, codeFiles, ticketWritings }: FrameState, id: string) => {
  const tab = codeTabAt(id)
  const linked = folderTabAt(id)
  const fileId = linked ? fileIdOf(linked) : tab && codeTabId(tab)
  const file = fileId && codeFiles.all().get(fileId)
  if (file) {
    return file.isUnsaved || file.isSaving || file.error !== undefined
  }
  const writing = writings.all().get(id)
  if (writing) {
    return isUnsaved(writing) || writing.isSaving || writing.error !== undefined
  }
  const ticketId = trackerTabAt(id)?.ticketId
  const ticket = ticketId && ticketWritings.all().get(ticketId)
  return Boolean(ticket && isTicketUnsaved(ticket)) || Boolean(ticketId && ticketWritings.comments().has(ticketId))
}

/** Closes the tabs that a side has too many of, whatever led to the last one, and never one with something unsaved. */
export const useTabLimit = ({ state, ways }: Pick<FrameModel, 'state' | 'ways'>) => {
  const { places } = state
  const { sides } = places
  const close = useEffectEvent(() => {
    for (const side of [0, 1] as const) {
      const ids = places.tooMany(side, (id) => isHeld(state, id) || isAnswered(state, id))
      if (ids.length > 0) {
        ways.closeTabs(ids, side)
      }
    }
  })
  useEffect(() => close(), [sides])
}
