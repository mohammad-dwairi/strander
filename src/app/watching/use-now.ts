import { useEffect, useState } from 'react'

const MINUTE = 60_000

const toNextMinute = () => MINUTE - (Date.now() % MINUTE)

/**
 * The time, from the start of each minute, so that the day on screen changes at midnight and after the Mac slept. What is set
 * for today right after midnight would be for yesterday otherwise.
 */
export const useNow = () => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const turn = () => {
      update()
      timer = setTimeout(turn, toNextMinute())
    }
    let timer = setTimeout(turn, toNextMinute())
    window.addEventListener('focus', update)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', update)
    }
  }, [])
  return now
}
