import { useEffect, useState } from 'react'

/** A value once it has stayed the same for a moment, so that not every key asks Git something. */
export const useSettled = <T>(value: T, wait: number): T => {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return settled
}
