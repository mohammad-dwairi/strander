import { type FC, useLayoutEffect, useRef } from 'react'

import type { Screen } from './screen'
import styles from './terminal-screen.module.css'

interface TerminalScreenProps {
  readonly screen: Screen
}

/** Shows the screen of a terminal, which goes on when it is not shown. */
export const TerminalScreen: FC<TerminalScreenProps> = ({ screen }) => {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => screen.mount(host.current!), [screen])
  return <div ref={host} className={styles.screen} />
}
