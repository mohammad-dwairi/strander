import { type RefObject, useState } from 'react'

import type { useTree } from '@components/markdown'
import { documentCopy, usePrint, useSaveCopy, useWhenRead } from '@records/copy'
import { markdownCopy } from './markdown'
import { snapshotOf } from './snapshot'

export interface CopiedDocument {
  readonly title: string
  readonly text: string
  readonly tree: ReturnType<typeof useTree>
  /** The day of the copy, in words. */
  readonly date: string
}

/** Makes a copy of a document as it is drawn on `sheet`. `make` says whether it was saved. */
export const useMakeCopy = (sheet: RefObject<HTMLElement | null>, { title, text, tree, date }: CopiedDocument) => {
  const save = useSaveCopy()
  const print = usePrint()
  const whenRead = useWhenRead()
  const [isReading, setReading] = useState(false)
  const make = async (format: 'web' | 'pdf' | 'markdown') => {
    if (!sheet.current || typeof tree === 'string') {
      return false
    }
    setReading(true)
    await whenRead(sheet.current)
    setReading(false)
    // They left meanwhile.
    if (!sheet.current) {
      return false
    }
    if (format === 'pdf') {
      await print.mutateAsync()
      return false
    }
    const shown = (href: string) => sheet.current!.querySelector(`[data-copied="${CSS.escape(href)}"]`)
    const copy =
      format === 'web'
        ? documentCopy(snapshotOf(sheet.current))
        : ({
            kind: 'markdown',
            text: markdownCopy(title, text, tree, shown, date)
          } as const)
    return Boolean(await save.mutateAsync({ title, copy }))
  }
  return {
    make,
    isPending: isReading || save.isPending || print.isPending,
    error: save.error ?? print.error
  }
}
