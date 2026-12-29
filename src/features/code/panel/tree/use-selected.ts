import { useState } from 'react'

export interface Shown {
  readonly openPath?: string
  /** Changes when the open file is to come into sight. */
  readonly asked: number
  /** What was created or named last. */
  readonly newEntry?: { readonly path: string }
}

/** The rows that the person selected, which begin anew with each file that comes on screen. */
export const useSelected = ({ openPath, asked, newEntry }: Shown) => {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(openPath === undefined ? [] : [openPath]))
  const [seen, setSeen] = useState({ openPath, asked, newEntry })
  if (openPath !== seen.openPath || asked !== seen.asked) {
    setSeen({ openPath, asked, newEntry })
    // A press on the row selected it already, and the next one with ⇧ goes from there.
    if (openPath === undefined || selected.size !== 1 || !selected.has(openPath)) {
      setSelected(new Set(openPath === undefined ? [] : [openPath]))
    }
  } else if (newEntry !== seen.newEntry) {
    setSeen({ openPath, asked, newEntry })
    if (newEntry) {
      setSelected(new Set([newEntry.path]))
    }
  }
  return [selected, setSelected] as const
}
