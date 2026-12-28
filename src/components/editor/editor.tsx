import type { Root } from 'mdast'
import { type FC, useLayoutEffect, useRef, useState } from 'react'

import { useSyntax } from '@components/markdown'
import styles from './editor.module.css'
import type { Level } from './kinds'
import { Plain } from './plain'
import { Surface } from './surface'

export interface EditorProps {
  /** Names the text to assistive technology. */
  readonly label: string
  /** Markdown, as it is kept. */
  readonly text: string
  readonly onChange: (text: string) => void
  /** The level of its largest headings, as in `Markdown`. */
  readonly level: Level
  /** What an empty text asks for. */
  readonly placeholder: string
  readonly maxLength: number
  /** Whether each line stays one, for a text that was never written as Markdown. */
  readonly keepsLines?: boolean
  /** Whether it can be presented, so that a person may say where a new screen starts. */
  readonly hasScreens?: boolean
  /** Whether it is all of the page, so that a press anywhere below it goes on writing. */
  readonly isPage?: boolean
  /** Whether it is in a small box that can be zoomed: there it has no handles beside its blocks, only their keys. */
  readonly isInCard?: boolean
  /** Where on the screen the cursor starts, and at the end of a text that says none. */
  readonly startsAt?: { readonly x: number; readonly y: number } | 'end'
  /** Whether it takes the focus once it is there, unless the person writes in another field by then. */
  readonly autoFocus?: boolean
  /** The letters of the sentences that are marked, as `newSentences` gives them. */
  readonly marked?: ReadonlySet<string>
}

/**
 * A text that looks finished while it is written. It is Markdown before and after: what nobody changes stays sign for
 * sign, and the text says what is a heading or a list and never how one looks. A text that changes elsewhere, such as on the
 * other side of the page, changes here too, around the cursor. Nothing in it acts but a link to a file of
 * the code, as in `Markdown`.
 */
export const Editor: FC<EditorProps> = ({ text, onChange, ...props }) => {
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
