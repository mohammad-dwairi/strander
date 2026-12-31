import { type CSSProperties, type FC, type KeyboardEvent, use, useMemo, useRef, useState } from 'react'

import { ResizeHandle } from '@components/controls'
import { actionIn } from '@components/keymap'
import { FileLinksContext } from '@components/links'
import type { OneProject } from '@ipc/types/one-project'
import type { Tour } from '@ipc/types/tour'
import type { TourStep } from '@ipc/types/tour-step'
import { FullPicture } from './full-picture'
import { noteOf } from './note-of'
import { Steps } from './steps'
import { StopPane } from './stop-pane'
import { Strand } from './strand'
import styles from './tour.module.css'
import type { TourPageProps } from './tour-page'
import { type Stop, useStops } from './use-stops'

export interface TourViewProps extends Pick<TourPageProps, 'at' | 'onGo' | 'width'> {
  readonly title: string
  readonly tour: Tour
  readonly project: OneProject
  readonly onChange: (step: number, changed: Partial<TourStep>) => void
}

const NOWHERE: readonly Stop[] = []

/** Whether a key is needed by what has the focus, such as to go through a text that is written there. */
const isWriting = (target: EventTarget) =>
  target instanceof Element && target.closest('input, textarea, [contenteditable=true]') !== null

export const TourView: FC<TourViewProps> = ({ title, tour, project, at, onGo, onChange, width }) => {
  const { steps } = tour
  /** Where the person looks around, which ends when they go on. */
  const [aside, setAside] = useState<Stop>()
  const view = useRef<HTMLDivElement>(null)
  const outer = use(FileLinksContext)
  // In the texts of a tour, a link to code shows that beside them.
  const links = useMemo(
    () =>
      outer && {
        ...outer,
        open: (...[file, lines]: Parameters<typeof outer.open>) =>
          setAside({ file, lines: lines ? { from: lines.from, to: lines.to } : null, commit: lines?.commit ?? null })
      },
    [outer]
  )
  const stops = useStops(steps, project)
  const [asideStop] = useStops(
    useMemo(() => (aside ? [aside] : NOWHERE), [aside]),
    project
  )
  const notes = steps.map((step, at) => noteOf(step, stops[at]))

  const go = (step: number) => {
    setAside(undefined)
    onGo(step)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const action = event.defaultPrevented || isWriting(event.target) ? undefined : actionIn('tour', event)
    const next = action && at + (action === 'nextStep' ? 1 : -1)
    if (next !== undefined && next >= 0 && next <= steps.length) {
      event.preventDefault()
      go(next)
    }
  }

  const shown = aside && asideStop ? { stop: aside, found: asideStop } : { stop: steps[at - 1], found: stops[at - 1] }
  return (
    <div
      ref={view}
      data-keys="tour"
      tabIndex={-1}
      className={styles.tour}
      style={{ '--width-tour': `${width.size}px` } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      <FileLinksContext value={links}>
        <Steps
          title={title}
          tour={tour}
          at={at}
          stops={stops}
          notes={notes}
          onGo={go}
          onStillRight={(changed) => {
            onChange(at, changed)
            // The button goes, and the keys of the tour go on.
            view.current!.focus({ preventScroll: true })
          }}
        />
      </FileLinksContext>
      <div className={styles.beside}>
        <ResizeHandle label="Resize the steps" side="left" property="--width-tour" {...width} />
        {shown.stop ? (
          <StopPane
            {...shown}
            isAside={aside !== undefined}
            at={at}
            steps={steps}
            stops={stops}
            onGo={go}
            onOpen={outer?.open}
          />
        ) : (
          <FullPicture tour={tour} notes={notes} onGo={go} />
        )}
      </div>
      {!aside && at > 0 && <Strand key={at} isChanged={notes[at - 1] !== undefined} />}
    </div>
  )
}
