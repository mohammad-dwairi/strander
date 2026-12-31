import { useState } from 'react'

/** How large the person made something on this Mac, or its first size, with its limits, as a `ResizeHandle` takes them. */
export const useKeptSize = (key: string, first: number, least: number, most: number) => {
  const [size, setSize] = useState(() => {
    try {
      const kept = Number(localStorage.getItem(key) ?? first)
      return kept >= least && kept <= most ? kept : first
    } catch {
      return first
    }
  })
  return {
    size,
    first,
    least,
    most,
    onChange: (size: number) => {
      setSize(size)
      try {
        localStorage.setItem(key, String(size))
      } catch {
        // Storage that is refused or full changes only how large the next launch draws it.
      }
    }
  }
}
