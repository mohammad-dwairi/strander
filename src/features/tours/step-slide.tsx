import { type FC, use, useMemo } from 'react'

import { FileLinksContext } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'
import type { TourStep } from '@ipc/types/tour-step'
import { Slide } from './slide'
import { StepCard, type StepCardProps } from './step-card'
import type { FoundStop } from './stop'
import { Strand } from './strand'
import { usePointed } from './use-pointed'
import { useStops } from './use-stops'

export interface StepSlideProps extends Pick<StepCardProps, 'place' | 'onStillRight' | 'onComment'> {
  readonly step: TourStep
  readonly found?: FoundStop
}

const NOWHERE: readonly TourCode[] = []

/** A step with its code, whose words light up the lines that they are about. `place` has to stay the same one. */
export const StepSlide: FC<StepSlideProps> = ({ step, found, place, ...on }) => {
  const outer = use(FileLinksContext)
  const { links, other, lit, isHeld, words, release } = usePointed(step.code, place)
  const [foundOther] = useStops(
    useMemo(() => (other ? [other] : NOWHERE), [other]),
    place
  )
  const code = other ?? step.code
  const shown = other ? foundOther : found
  return (
    <>
      <FileLinksContext value={links}>
        <Slide step={step}>
          {code && shown && (
            <StepCard
              key={code.file}
              code={code}
              found={shown}
              lit={lit}
              isHeld={isHeld}
              place={place}
              own={other && step.code ? step.code : undefined}
              onBack={release}
              onOpen={outer?.open}
              {...on}
            />
          )}
        </Slide>
      </FileLinksContext>
      {words && lit && <Strand words={words} />}
    </>
  )
}
