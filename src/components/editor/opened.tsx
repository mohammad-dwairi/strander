import type { Root } from 'mdast'
import { type FC, useLayoutEffect, useRef, useState } from 'react'

import { useSyntax } from '@components/markdown'
import type { EditorProps } from './editor'
import styles from './editor.module.css'
import { Plain } from './plain'
import { Surface } from './surface'

/** The editor of a text, as it is once the text was read. */
export const Opened: FC<EditorProps> = ({ text, onChange, ...props }) => {
  const [opened, setOpened] = useState({ text, turn: 0 })
  const written = useRef(text)
  // Any other text than the one that was written here last comes from elsewhere, such as the other side of the page.
  useLayoutEffect(() => {
    if (text === written.current) {
      return
    }
    written.current = text
    setOpened(({ turn }) => ({ text, turn: turn + 1 }))
  }, [text])
  const syntax = useSyntax(opened.text)
  /** The last one that was read, which stays while a long one is read beside the page. */
  const [ready, setReady] = useState<Ready>()
  if (syntax !== 'waiting' && ready?.turn !== opened.turn) {
    setReady({ ...opened, syntax })
  }
  /** How often it had to begin anew, because what came could not be put into what is there. */
  const [anew, setAnew] = useState(0)
  const write = (text: string) => {
    written.current = text
    onChange(text)
  }
  if (!ready) {
    return <div aria-busy className={styles.waiting} />
  }
  if (ready.syntax === 'refused') {
    return <Plain key={ready.turn} {...props} text={text} onChange={write} />
  }
  return (
    <Surface
      key={anew}
      {...props}
      text={ready.text}
      syntax={ready.syntax}
      turn={ready.turn}
      isAwaiting={ready.turn !== opened.turn}
      onChange={write}
      onAnew={() => setAnew(anew + 1)}
    />
  )
}

/** A text that was read. */
interface Ready {
  readonly text: string
  readonly turn: number
  readonly syntax: Root | 'refused'
}
