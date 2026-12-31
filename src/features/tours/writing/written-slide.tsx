import type { FC } from 'react'

import { withStep } from './edits'
import { WrittenOpening, type WrittenOpeningProps } from './written-opening'
import { WrittenStep, type WrittenStepProps } from './written-step'

export interface WrittenSlideProps
  extends WrittenOpeningProps, Pick<WrittenStepProps, 'found' | 'place' | 'finder' | 'onStillRight'> {
  /** The number of the step, from 1, and 0 for the opening. */
  readonly at: number
}

/** The opening of a tour or one of its steps, to write in. */
export const WrittenSlide: FC<WrittenSlideProps> = ({ at, found, place, finder, onStillRight, ...opening }) => {
  const step = opening.tour.steps[at - 1]
  return step ? (
    <WrittenStep
      key={at}
      step={step}
      found={found}
      place={place}
      finder={finder}
      onChange={(change) => opening.onChange(withStep(at, change))}
      onStillRight={onStillRight}
    />
  ) : (
    <WrittenOpening {...opening} />
  )
}
