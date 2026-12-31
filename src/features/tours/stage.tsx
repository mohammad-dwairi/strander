import { type FC, type KeyboardEvent, useCallback, useLayoutEffect, useMemo, useRef } from 'react'

import { actionIn } from '@components/keymap'
import type { OneProject } from '@ipc/types/one-project'
import type { Tour } from '@ipc/types/tour'
import type { TourCode } from '@ipc/types/tour-code'
import type { FileRoot } from '@records/codebase'
import { Dots } from './dots'
import { noteOf } from './note-of'
import type { OpenPull, PullSpot } from './open-pull'
import { Opening } from './opening'
import { PullLinks } from './pull-links'
import styles from './stage.module.css'
import { StageHead } from './stage-head'
import { StepSlide } from './step-slide'
import type { StillRightProps } from './still-right'
import { usePull } from './use-pull'
import { useStops } from './use-stops'
import { filesOfPull, MOST_STEPS, nearFiles, withNew, type WrittenOpeningProps, WrittenSlide } from './writing'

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
  /** What changes the tour, while it is written. */
  readonly writing?: Pick<WrittenOpeningProps, 'onRename' | 'onChange'>
  /** Begins to write it, or is done with that. */
  readonly onWrite: (isWritten: boolean) => void
  /** Whether all of it is saved, or nothing while nobody wrote in it. */
  readonly isSaved?: boolean
  /** The codebases of the project, and the files that are open in tabs. */
  readonly roots: readonly FileRoot[]
  readonly openFiles: readonly string[]
}

/** Where the arrows move the cursor or a choice, and not the tour. */
const TYPED = 'textarea, input, [contenteditable=true], .cm-content[tabindex], [role=grid], [role=menu]'

/** A tour as it is read: one step at a time, with dots for all of them below. */
export const Stage: FC<StageProps> = ({
  title,
  tour,
  project,
  at,
  onGo,
  onStillRight,
  onOpenPull,
  onEnd,
  writing,
  onWrite,
  isSaved,
  roots,
  openFiles
}) => {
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
  const readOn = () => {
    const column = stage.current!.querySelector<HTMLElement>('[data-column]')!
    // A new step begins with the cursor in its title.
    if (!column.contains(document.activeElement)) {
      column.focus({ preventScroll: true })
    }
  }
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
    if (!action || (writing && (event.target as Element).closest(TYPED))) {
      return
    }
    event.preventDefault()
    const next = at + (action === 'nextStep' ? 1 : -1)
    if (next >= 0 && next <= steps.length) {
      onGo(next)
    }
  }
  const step = steps[at - 1]
  const finder = useMemo(
    () => ({ roots, ...(pull ? filesOfPull(pull) : nearFiles(steps, openFiles)) }),
    [openFiles, pull, roots, steps]
  )
  const canAdd = steps.length < MOST_STEPS
  /** Puts a new step behind the one that is shown, or last from the opening. */
  const add = () => {
    const behind = at || steps.length
    writing?.onChange(withNew(behind))
    onGo(behind + 1)
  }
  return (
    <div className={styles.place}>
      <div ref={stage} data-keys="tour" tabIndex={-1} className={styles.stage} onKeyDown={onKeyDown}>
        <StageHead
          title={step ? title : undefined}
          isWritten={writing !== undefined}
          isSaved={isSaved}
          onWrite={onWrite}
          onEnd={onEnd}
        />
        <PullLinks pull={pull} onOpen={openFile}>
          {writing && (
            <WrittenSlide
              title={title}
              tour={tour}
              at={at}
              found={stops[at - 1]}
              place={place}
              finder={finder}
              {...writing}
              onAdd={add}
              onGo={onGo}
              onStillRight={onStillRight}
            />
          )}
          {!writing && step && (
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
          )}
          {!writing && !step && <Opening title={title} tour={tour} pull={pull} onOpenPull={onOpenPull} onGo={onGo} />}
        </PullLinks>
        <Dots
          titles={[title, ...steps.map(({ title }) => title.trim() || 'A step without a name yet')]}
          at={at}
          notes={notes}
          onGo={onGo}
          onAdd={writing && canAdd ? add : undefined}
        />
      </div>
    </div>
  )
}
