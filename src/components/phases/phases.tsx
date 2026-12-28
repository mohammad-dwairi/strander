import { type FC, use, useEffect } from 'react'

import { LiveContext } from '@components/links'
import { Drawn } from './drawn'
import type { Phase, Progress } from './read-phases'

export interface PhasesProps {
  readonly phases: readonly Phase[]
}

const NONE: ReadonlyMap<string, Progress> = new Map()

/** A plan over time. How far each part is comes from the tracker, where the text can lead to one. */
export const Phases: FC<PhasesProps> = ({ phases }) => {
  const live = use(LiveContext)
  const hrefs = phases.flatMap(({ href }) => href ?? [])
  const ask = live?.ask
  const asked = hrefs.join(' ')
  useEffect(() => {
    if (asked) {
      ask?.(asked.split(' '))
    }
  }, [ask, asked])
  if (!live || hrefs.length === 0) {
    return <Drawn phases={phases} progress={NONE} />
  }
  return live.follow(hrefs, (progress) => <Drawn phases={phases} progress={progress} onOpen={live.open} />)
}
