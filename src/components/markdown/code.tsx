import { type FC, type ReactNode, useEffect, useMemo, useState } from 'react'

import { hasColours, readLanguage, wordsOf } from '@components/code'

export interface CodeProps {
  /** What the text says of its language, such as "ts". */
  readonly language: string
  readonly text: string
}

/** A block of code, whose words get their colours once its language is read. */
export const Code: FC<CodeProps> = ({ language, text }) => {
  // It says only that there is something to draw again.
  const [, setRead] = useState('')
  const words = wordsOf(language, text)
  const isUnread = words === undefined && hasColours(language)
  useEffect(() => {
    let isGone = false
    if (isUnread) {
      void readLanguage(language).then(() => !isGone && setRead(language))
    }
    return () => {
      isGone = true
    }
  }, [isUnread, language])
  const drawn = useMemo(() => {
    let at = 0
    const parts: ReactNode[] = []
    for (const { from, to, className } of words ?? []) {
      parts.push(
        text.slice(at, from),
        <span key={from} className={className}>
          {text.slice(from, to)}
        </span>
      )
      at = to
    }
    return [...parts, text.slice(at)]
  }, [text, words])
  return (
    <pre data-language={language}>
      <code>{drawn}</code>
    </pre>
  )
}
