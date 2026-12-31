import { type FC, useMemo, useState } from 'react'

import { GuidedCode, type LineRange } from '@components/code'
import { Fold } from './fold'
import { placeOf, shownFile } from './shown-file'
import type { FoundStop } from './use-stops'

export interface CardCodeProps {
  readonly name: string
  readonly found: Extract<FoundStop, { state: 'there' }>
  readonly hasOld: boolean
  /** The lines that some words are about, as they are counted by now. */
  readonly lit?: LineRange
  /** Whether these were pressed, so that they are shown wherever they are. */
  readonly isHeld: boolean
}

/** The lines that a step is about, with what is around them. */
export const CardCode: FC<CardCodeProps> = ({ name, found, hasOld, lit, isHeld }) => {
  const [isWhole, setWhole] = useState(false)
  const file = useMemo(() => shownFile(found, { isWhole, hasOld }), [found, hasOld, isWhole])
  const place = useMemo(() => lit && placeOf(file, lit), [file, lit])
  if (isHeld && lit && !place && !isWhole) {
    setWhole(true)
  }
  const show = () => setWhole(true)
  return (
    <>
      <Fold count={file.above} where="above" onOpen={show} />
      <GuidedCode
        name={name}
        lines={file.lines}
        focus={file.focus}
        lit={place}
        isLed={isHeld && place !== undefined}
        stop={[isWhole, isHeld && lit?.from].join(' ')}
      />
      <Fold count={file.below} where="below" onOpen={show} />
    </>
  )
}
