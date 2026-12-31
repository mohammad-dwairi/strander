import { type FC, useLayoutEffect, useRef } from 'react'

import { guide, type Guided } from './guide'
import styles from './guided-code.module.css'

export interface GuidedCodeProps extends Guided {
  /** The name of the file, which tells the language. */
  readonly name: string
}

/** Lines of a file with those that a step of a tour is about, and all else fainter. It is as high as they are, and scrolls where that is too high. */
export const GuidedCode: FC<GuidedCodeProps> = ({ name, lines, focus, lit, isLed, stop }) => {
  const host = useRef<HTMLDivElement>(null)
  const drawn = useRef<ReturnType<typeof guide>>(undefined)
  useLayoutEffect(() => {
    const code = guide(host.current!, name)
    drawn.current = code
    return () => {
      drawn.current = undefined
      code.dispose()
    }
  }, [name])
  // Also after the one above drew another file.
  useLayoutEffect(() => drawn.current!.show({ lines, focus, lit, isLed, stop }), [name, lines, focus, lit, isLed, stop])
  return <div ref={host} className={styles.view} />
}
