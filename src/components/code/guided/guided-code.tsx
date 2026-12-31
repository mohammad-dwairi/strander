import { type FC, useEffectEvent, useLayoutEffect, useRef } from 'react'

import { guide, type Guided } from './guide'
import styles from './guided-code.module.css'
import type { OnPick } from './picking'

export interface GuidedCodeProps extends Omit<Guided, 'isPicked'> {
  /** The name of the file, which tells the language. */
  readonly name: string
  /** Lets the person say which lines count, and hears them, counted in those that are shown. */
  readonly onPick?: OnPick
}

/** Lines of a file with those that a step of a tour is about, and all else fainter. It is as high as they are, and scrolls where that is too high. */
export const GuidedCode: FC<GuidedCodeProps> = ({ name, lines, focus, lit, isLed, stop, onPick }) => {
  const host = useRef<HTMLDivElement>(null)
  const drawn = useRef<ReturnType<typeof guide>>(undefined)
  const pick = useEffectEvent<OnPick>((...picked) => onPick?.(...picked))
  useLayoutEffect(() => {
    const code = guide(host.current!, name, (...picked) => pick(...picked))
    drawn.current = code
    return () => {
      drawn.current = undefined
      code.dispose()
    }
  }, [name])
  // Also after the one above drew another file.
  const isPicked = onPick !== undefined
  useLayoutEffect(
    () => drawn.current!.show({ lines, focus, lit, isLed, isPicked, stop }),
    [name, lines, focus, lit, isLed, isPicked, stop]
  )
  return <div ref={host} className={styles.view} />
}
