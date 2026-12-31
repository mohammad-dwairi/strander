import { use, useMemo, useState } from 'react'

import { FileLinksContext, type PointedLink } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'
import { isOfStep } from './pinned-links'
import { type TourPlace, useStops } from './use-stops'

const NOWHERE: readonly TourCode[] = []

/** The lines that a link leads to. Where it names no commit, they can have been counted in that of the step. */
const codeOf = ({ file, lines }: PointedLink, own: TourCode | null, { pull }: TourPlace): TourCode => ({
  file,
  lines: lines ? { from: lines.from, to: lines.to } : null,
  commit: lines?.commit ?? (own && isOfStep(file, own) ? own.commit : null),
  side: pull ? ((own?.file === file ? own.side : null) ?? 'after') : null
})

/**
 * The words in the text of a step that the person points at, or pressed. These light up their lines, and words about
 * another file bring that in the place of the step's own. `links` is what the links of the text get for that.
 */
export const usePointed = (own: TourCode | null, place: TourPlace) => {
  const [over, setOver] = useState<PointedLink>()
  /** What was pressed, which stays. */
  const [held, setHeld] = useState<PointedLink>()
  const outer = use(FileLinksContext)
  // What was pressed says which file is shown.
  const other = held?.file === own?.file ? undefined : held
  const now = over?.file === (other ?? own)?.file ? over : held
  const [found] = useStops(
    useMemo(() => (now?.lines ? [codeOf(now, own, place)] : NOWHERE), [now, own, place]),
    place
  )
  const links = useMemo(
    () => outer && { ...outer, lead: { pointed: now, point: setOver, hold: setHeld } },
    [now, outer]
  )
  return {
    links,
    /** The code of another file that the person looks at. */
    other: useMemo(() => other && codeOf(other, own, place), [other, own, place]),
    /** Whether the lines are to stay lit up. */
    isHeld: now !== undefined && now === held,
    lit: found?.state === 'there' ? found.found?.now : undefined,
    words: now?.words,
    release: () => setHeld(undefined)
  }
}
