import { type FC, use, useMemo } from 'react'

import { FileLinksContext, nameOfFile } from '@components/links'
import type { OneProject } from '@ipc/types/one-project'
import type { TourCode } from '@ipc/types/tour-code'
import type { TourStep } from '@ipc/types/tour-step'
import { CodeCard } from './code-card'
import { Slide } from './slide'
import type { StillRightProps } from './still-right'
import { Strand } from './strand'
import { usePointed } from './use-pointed'
import { type FoundStop, useStops } from './use-stops'

export interface StepSlideProps {
  readonly step: TourStep
  readonly found?: FoundStop
  readonly project: OneProject
  readonly onStillRight: StillRightProps['onStillRight']
}

const NOWHERE: readonly TourCode[] = []

/** A step with its code, whose words light up the lines that they are about. */
export const StepSlide: FC<StepSlideProps> = ({ step, found, project, onStillRight }) => {
  const outer = use(FileLinksContext)
  const { links, other, lit, isHeld, words, release } = usePointed(step.code, project)
  const [foundOther] = useStops(
    useMemo(() => (other ? [other] : NOWHERE), [other]),
    project
  )
  const code = other ?? step.code
  const shown = other ? foundOther : found
  return (
    <>
      <FileLinksContext value={links}>
        <Slide step={step}>
          {code && shown && (
            <CodeCard
              key={code.file}
              code={code}
              found={shown}
              lit={lit}
              isHeld={isHeld}
              back={other && step.code ? { name: nameOfFile(step.code.file), onBack: release } : undefined}
              onStillRight={onStillRight}
              onOpen={outer?.open}
            />
          )}
        </Slide>
      </FileLinksContext>
      {words && lit && <Strand words={words} />}
    </>
  )
}
