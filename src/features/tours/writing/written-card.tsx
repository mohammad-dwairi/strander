import { type FC, useMemo, useState } from 'react'

import { GuidedCode, type LineRange } from '@components/code'
import { nameOfFile } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'
import { useCommitOf } from '@records/git'
import { errorWords } from '@records/words'
import styles from '../code-card.module.css'
import { CodeNote } from '../code-note'
import { placeOf, shownFile } from '../shown-file'
import type { StillRightProps } from '../still-right'
import type { FoundStop, StopThere } from '../stop'
import type { PullNow } from '../use-pull'
import { CardHead } from './card-head'
import { pickedLines } from './picked'
import type { WrittenCode } from './use-written-code'

export interface WrittenCardProps {
  readonly code: TourCode
  readonly found: FoundStop
  /** The code of the step itself, which can be another one. */
  readonly own: TourCode | null
  /** The pull request that the tour leads through. */
  readonly pull?: PullNow
  readonly written: WrittenCode
  readonly onStillRight: StillRightProps['onStillRight']
}

const thereOf = (found: FoundStop): StopThere | undefined => (found.state === 'there' ? found : undefined)

/** The commit that has the lines of a side of a pull request by now. */
const commitOn = (side: TourCode['side'], { read }: PullNow) => (side === 'before' ? read?.base : read?.head) ?? null

/** In a pull request a link can lead only to the side that a reader is shown of its file. */
const sideOfLink = (file: string, own: TourCode | null, pull?: PullNow) =>
  pull && ((own?.file === file ? own.side : undefined) ?? 'after')

/** The file with all of its lines, and where some that are lit up stand in it. */
const useWhole = (there: StopThere | undefined, hasOld: boolean, lit?: LineRange) => {
  const file = useMemo(() => there && shownFile(there, { isWhole: true, hasOld }), [hasOld, there])
  const place = useMemo(() => file && lit && placeOf(file.lines, lit, there?.change?.side), [file, lit, there])
  return { file, place }
}

/** The whole file of a step while it is written, in which the person drags over the lines that count. */
export const WrittenCard: FC<WrittenCardProps> = ({ code, found, own, pull, written, onStillRight }) => {
  const { isAiming, isPicked, isHeld, lit, pick } = written
  const [hasOld, setOld] = useState(false)
  const there = thereOf(found)
  const name = nameOfFile(code.file)
  const committed = useCommitOf(pull ? undefined : there?.codebase, there?.path ?? '')
  const { file, place } = useWhole(there, hasOld, lit)
  const take = (picked: LineRange, isDrag: boolean) => {
    // A press alone is mostly none that is meant for the lines that are there already.
    const isMeant = isDrag || isAiming || code.lines === null
    const side = isAiming ? sideOfLink(code.file, own, pull) : undefined
    const taken = file && isMeant ? pickedLines(file.lines, picked, pull !== undefined, side) : undefined
    if (taken) {
      setOld(false)
      pick({ file: code.file, ...taken, commit: pull ? commitOn(taken.side, pull) : (committed ?? null) })
    }
  }
  return (
    <section aria-label={name} aria-busy={found.state === 'reading'} className={styles.card}>
      <CardHead file={code.file} now={there?.found?.now} isThere={there !== undefined} own={own} written={written} />
      <CodeNote
        code={code}
        found={found}
        hasOld={hasOld}
        onSwitchOld={() => setOld(!hasOld)}
        onStillRight={isPicked && !isAiming ? onStillRight : undefined}
      />
      {found.state === 'failed' && <p className={styles.nothing}>{errorWords(found.error)}</p>}
      {file && (
        <GuidedCode
          name={name}
          lines={file.lines}
          focus={file.focus}
          lit={place}
          isLed={isHeld && place !== undefined}
          stop={String(isHeld && lit?.from)}
          onPick={isPicked ? take : undefined}
        />
      )}
    </section>
  )
}
