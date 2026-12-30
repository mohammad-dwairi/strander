import { useState } from 'react'

/** How the person looks at the pages of HTML in this window. */
export const usePageFiles = () => {
  /** The page on each side whose file is shown in place of what it looks like. */
  const [ids, setIds] = useState<Readonly<Record<number, string | undefined>>>({})
  /** The pages that are in the other one of the two themes. */
  const [turned, setTurned] = useState<readonly string[]>([])
  const isShown = (side: 0 | 1, id?: string) => id !== undefined && ids[side] === id
  return {
    isShown,
    switchFile: (side: 0 | 1, id: string) => setIds({ ...ids, [side]: isShown(side, id) ? undefined : id }),
    isTurned: (id: string) => turned.includes(id),
    turn: (id: string) => setTurned(turned.includes(id) ? turned.filter((one) => one !== id) : [...turned, id])
  }
}
