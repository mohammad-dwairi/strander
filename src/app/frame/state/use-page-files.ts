import { useState } from 'react'

/** The page of HTML on each side whose file is shown in place of what it looks like. */
export const usePageFiles = () => {
  const [ids, setIds] = useState<Readonly<Record<number, string | undefined>>>({})
  const isShown = (side: 0 | 1, id?: string) => id !== undefined && ids[side] === id
  return {
    isShown,
    switchFile: (side: 0 | 1, id: string) => setIds({ ...ids, [side]: isShown(side, id) ? undefined : id })
  }
}
