import { type FC, type KeyboardEvent, useCallback, useLayoutEffect, useMemo, useRef } from 'react'

import { IconButton } from '@components/controls'
import { actionIn } from '@components/keymap'
import type { OneProject } from '@ipc/types/one-project'
import type { Tour } from '@ipc/types/tour'
import type { TourCode } from '@ipc/types/tour-code'
import { Dots } from './dots'
import { noteOf } from './note-of'
import type { OpenPull, PullSpot } from './open-pull'
import { Opening } from './opening'
import { PullLinks } from './pull-links'
import styles from './stage.module.css'
import { StepSlide } from './step-slide'
import type { StillRightProps } from './still-right'
import { usePull } from './use-pull'
import { useStops } from './use-stops'

export interface StageProps {
  readonly title: string
  readonly tour: Tour
  readonly project: OneProject
  /** The step that the person is at, from 1, and 0 for the opening. */
  readonly at: number
  readonly onGo: (step: number) => void
  readonly onStillRight: StillRightProps['onStillRight']
  readonly onOpenPull: OpenPull
  /** Goes back to the window, where the tour covers that. */
  readonly onEnd?: () => void
}

/** A tour as it is read: one step at a time, with dots for all of them below. */
export const Stage: FC<StageProps> = ({ title, tour, project, at, onGo, onStillRight, onOpenPull, onEnd }) => {
  const { steps } = tour
  const stage = useRef<HTMLDivElement>(null)
  const codes = useMemo(() => steps.flatMap(({ code }): TourCode[] => (code ? [code] : [])), [steps])
  const pull = usePull(tour.pull, project)
  const place = useMemo(() => ({ project, pull }), [project, pull])
  const found = useStops(codes, place)
  const codebaseId = pull?.codebase?.id
  const openAt = useCallback(
    (at: PullSpot) => codebaseId && pull && onOpenPull(codebaseId, pull.number, at),
    [codebaseId, onOpenPull, pull]
  )
  const openFile = useCallback((path: string) => openAt({ path }), [openAt])
  const stops = steps.map(({ code }) => (code ? found[codes.indexOf(code)] : undefined))
  const notes = [undefined, ...steps.map(({ code }, at) => (code ? noteOf(code, stops[at]!) : undefined))]
  const readOn = () => stage.current!.querySelector<HTMLElement>('[data-column]')!.focus({ preventScroll: true })
  const isIn = useRef(onEnd !== undefined)
  // The keys go to the text, whichever step it is of. At first, a tab gets them only where they wait for it.
  useLayoutEffect(() => {
    const { activeElement, body } = document
    isIn.current ||= activeElement !== body && activeElement!.contains(stage.current)
    const isOnDots = stage.current!.querySelector('nav')!.contains(activeElement)
    if (isIn.current && !isOnDots) {
      readOn()
    }
    isIn.current = true
  }, [at])
  const onKeyDown = (event: KeyboardEvent) => {
    const action = event.defaultPrevented ? undefined : actionIn('tour', event)
    if (!action) {
      return
    }
    event.preventDefault()
    const next = at + (action === 'nextStep' ? 1 : -1)
    if (next >= 0 && next <= steps.length) {
      onGo(next)
    }
  }
  const step = steps[at - 1]
  return (
    <div className={styles.place}>
      <div ref={stage} data-keys="tour" tabIndex={-1} className={styles.stage} onKeyDown={onKeyDown}>
        {onEnd && (
          <header data-tauri-drag-region="" className={styles.head}>
            <span>{step && title}</span>
            <IconButton icon="close" label="Close the tour" fixedKeys="Esc" onPress={onEnd} />
          </header>
        )}
        <PullLinks pull={pull} onOpen={openFile}>
          {step ? (
            <StepSlide
              key={at}
              step={step}
              found={stops[at - 1]}
              place={place}
              onComment={(comment) => openAt({ path: comment.path, comment })}
              onStillRight={(changed) => {
                onStillRight(changed)
                // The button goes, and the keys of the tour go on.
                readOn()
              }}
            />
          ) : (
            <Opening title={title} tour={tour} pull={pull} onOpenPull={onOpenPull} onGo={onGo} />
          )}
        </PullLinks>
        <Dots titles={[title, ...steps.map(({ title }) => title)]} at={at} notes={notes} onGo={onGo} />
      </div>
    </div>
  )
}
