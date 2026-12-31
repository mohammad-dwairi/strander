import { useCallback, useEffect, useRef, useState } from 'react'

import type { Aimed } from '@components/links'

/** Asks the person for the lines that some words are about, which they show in the code. */
export const useAiming = () => {
  const [words, setWords] = useState<string>()
  const waiting = useRef<(aimed?: Aimed) => void>(undefined)
  const end = useCallback((aimed?: Aimed) => {
    waiting.current?.(aimed)
    waiting.current = undefined
    setWords(undefined)
  }, [])
  const aim = useCallback(
    (words: string) => {
      end()
      return new Promise<Aimed | undefined>((resolve) => {
        waiting.current = resolve
        setWords(words)
      })
    },
    [end]
  )
  // Nobody can show it any more once the step is gone.
  useEffect(() => () => waiting.current?.(), [])
  return { words, aim, end }
}
