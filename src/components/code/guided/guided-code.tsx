import { type FC, useEffectEvent, useLayoutEffect, useRef } from 'react'

import { guide, type Guided } from './guide'
import styles from './guided-code.module.css'

export interface GuidedCodeProps extends Guided {
  /** The name of the file, which tells the language. */
  readonly name: string
  readonly onStep: (step: number) => void
}

/** A whole file with the lines that a step of a tour is about, and all else fainter. */
export const GuidedCode: FC<GuidedCodeProps> = ({ name, onStep, lines, focus, signs, stop }) => {
  const host = useRef<HTMLDivElement>(null)
  const drawn = useRef<ReturnType<typeof guide>>(undefined)
  const go = useEffectEvent(onStep)
  useLayoutEffect(() => {
    const code = guide(host.current!, name, (step) => go(step))
    drawn.current = code
    return () => {
      drawn.current = undefined
      code.dispose()
    }
  }, [name])
  // Also after the one above drew another file.
  useLayoutEffect(() => drawn.current!.show({ lines, focus, signs, stop }), [name, lines, focus, signs, stop])
  return <div ref={host} className={styles.view} />
}
