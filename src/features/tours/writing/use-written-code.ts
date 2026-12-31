import { useMemo, useState } from 'react'

import type { Aimed } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'
import type { TourStep } from '@ipc/types/tour-step'
import type { FoundStop } from '../stop'
import { usePointed } from '../use-pointed'
import { type TourPlace, useStops } from '../use-stops'
import { type Change, isBlankStep, withCode } from './edits'
import { stateOf } from './near-files'
import { aimedAt } from './picked'
import { useAiming } from './use-aiming'

export interface CodeOfStep {
  readonly step: TourStep
  readonly found?: FoundStop
  /** It has to stay the same one. */
  readonly place: TourPlace
  readonly onChange: (change: Change<TourStep>) => void
}

const NOWHERE: readonly TourCode[] = []

/** The step with its lines as they are counted by now, in no commit. */
const loose =
  (own: TourCode, found?: FoundStop): Change<TourStep> =>
  (step) => {
    const now = found?.state === 'there' ? found.found?.now : undefined
    return { ...step, code: { ...own, lines: now ? { from: now.from, to: now.to } : own.lines, commit: null } }
  }

/**
 * What stands beside a step while it is written, and what the person does there: they choose a file and lines in it, for
 * the step itself or for some of its words.
 */
export const useWrittenCode = ({ step, found, place, onChange }: CodeOfStep) => {
  const own = step.code
  const { pull } = place
  const { links, other, words, lit, ...pointed } = usePointed(own, place)
  const { words: aimedFor, aim, end } = useAiming()
  const isAiming = aimedFor !== undefined
  const [asked, setAsked] = useState<'step' | 'words' | undefined>(isBlankStep(step) ? 'step' : undefined)
  /** The file that was chosen for the words. */
  const [aimedFile, setAimedFile] = useState<string>()
  const wholeAimed = useMemo(
    () => (aimedFile ? { file: aimedFile, lines: null, ...stateOf(aimedFile, pull) } : undefined),
    [aimedFile, pull]
  )
  const elsewhere = wholeAimed ?? other
  const [foundElsewhere] = useStops(
    useMemo(() => (elsewhere ? [elsewhere] : NOWHERE), [elsewhere]),
    place
  )
  const code = elsewhere ?? own
  /** What a file is chosen for now. Words of a step without code need one first. */
  const choosing = asked ?? (isAiming && !code ? 'words' : undefined)

  const endAiming = (aimed?: Aimed) => {
    setAimedFile(undefined)
    setAsked(undefined)
    end(aimed)
  }
  return {
    ...pointed,
    /** Where nothing is chosen, the lines of the words that are pointed at. */
    lit: isAiming ? undefined : lit,
    isAiming,
    /** Whether lines are taken from what is shown: a file that only words lead to is there to look at. */
    isPicked: isAiming || !elsewhere,
    links: useMemo(() => links && { ...links, aim }, [aim, links]),
    /** The words whose lines are shown, while nothing is chosen. */
    words: isAiming || choosing ? undefined : words,
    code,
    shown: elsewhere ? foundElsewhere : found,
    isOwn: !elsewhere,
    aimedFor,
    choosing,
    chooseFor: setAsked,
    cancel: () => endAiming(),
    chooseFile: (file: string) => {
      setAsked(undefined)
      if (choosing === 'words') {
        setAimedFile(file)
      } else {
        onChange(withCode({ file, lines: null, ...stateOf(file, pull) }))
      }
    },
    /** Takes the lines that the person dragged over. */
    pick: (picked: TourCode) => {
      if (!isAiming) {
        onChange(withCode(picked))
        return
      }
      const { isLoose, ...aimed } = aimedAt(picked, own)
      if (isLoose && own) {
        onChange(loose(own, found))
      }
      endAiming(aimed)
    }
  }
}

export type WrittenCode = ReturnType<typeof useWrittenCode>
