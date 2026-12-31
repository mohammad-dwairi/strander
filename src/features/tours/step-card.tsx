import type { FC } from 'react'

import { type FileLinks, nameOfFile } from '@components/links'
import type { ReviewSpot } from '@ipc/types/review-spot'
import type { TourCode } from '@ipc/types/tour-code'
import { CodeCard, type CodeCardProps } from './code-card'
import { spotOf } from './spot-of'
import type { TourPlace } from './use-stops'

export interface StepCardProps extends Pick<CodeCardProps, 'code' | 'found' | 'lit' | 'isHeld' | 'onStillRight'> {
  readonly place: TourPlace
  /** The code of the step itself, while that of another file is shown. */
  readonly own?: TourCode
  readonly onBack: () => void
  readonly onOpen?: FileLinks['open']
  /** Begins a comment on lines of the pull request. */
  readonly onComment: (spot: ReviewSpot) => void
}

/** The code beside a step, with what can be done with it: open it, and in a pull request say something of its lines. */
export const StepCard: FC<StepCardProps> = ({ place: { pull }, own, onBack, onOpen, onComment, ...card }) => {
  const { code, found, lit, isHeld } = card
  const there = found.state === 'there' ? found : undefined
  const now = there?.found?.now
  // What was pressed says more closely what the person looks at.
  const lines = isHeld && lit ? lit : now
  const spot = there?.change && lines && pull?.read && spotOf(there.change, pull.read, lines)
  return (
    <CodeCard
      {...card}
      back={own && { name: nameOfFile(own.file), onBack }}
      onOpen={onOpen && (() => onOpen(code.file, now))}
      onComment={spot && (() => onComment(spot))}
    />
  )
}
