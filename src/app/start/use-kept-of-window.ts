import { useCallback, useEffect, useState } from 'react'

import type { ShownInFrame } from '@app/frame'
import { saveTyped } from '@app/typed'
import type { Shown } from '@ipc/types/shown'
import { useCreateCodeFiles } from '@records/codebase'
import { useCreateWritings } from '@records/item'
import { useCreateInstructionWritings } from '@records/project'
import { createQuestionDrafts } from '@records/question'
import { createTerminals } from '@records/terminal'
import { useCreateTicketWritings } from '@records/tracker'

export type KeptOfWindow = Omit<ReturnType<typeof useKeptOfWindow>, 'onShow' | 'isUpdating' | 'endUpdating'>

/**
 * What only this window has and nobody could bring back: what is typed and not saved, and the terminals with the programs
 * in them. It is kept above every workspace, and above what can fail while it is drawn.
 */
export const useKeptOfWindow = () => {
  const writings = useCreateWritings()
  const codeFiles = useCreateCodeFiles()
  const ticketWritings = useCreateTicketWritings()
  const instructionWritings = useCreateInstructionWritings()
  const [questionDrafts] = useState(createQuestionDrafts)
  const [terminals] = useState(createTerminals)
  /** What a notification leads to, until it is in sight. */
  const [shown, setShown] = useState<ShownInFrame>()
  const [isUpdating, setUpdating] = useState(false)
  const onShown = useCallback(() => setShown(undefined), [])
  const onUpdate = useCallback(() => setUpdating(true), [])
  const onShow = (shown: Shown) => (shown.is === 'update' ? onUpdate() : setShown(shown))
  const endUpdating = () => setUpdating(false)

  // The app can quit without a word to the page, so what is typed is saved when the person turns to something else.
  useEffect(() => {
    const saveAll = () => saveTyped({ writings, codeFiles, ticketWritings, instructionWritings })
    window.addEventListener('blur', saveAll)
    window.addEventListener('pagehide', saveAll)
    return () => {
      window.removeEventListener('blur', saveAll)
      window.removeEventListener('pagehide', saveAll)
    }
  }, [writings, codeFiles, ticketWritings, instructionWritings])

  return {
    writings,
    codeFiles,
    ticketWritings,
    instructionWritings,
    questionDrafts,
    terminals,
    shown,
    onShown,
    onShow,
    onUpdate,
    isUpdating,
    endUpdating
  }
}
