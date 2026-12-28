import { useEffect, useEffectEvent } from 'react'

/** How long it takes until the core is asked again, so that what comes at once is drawn at once, in milliseconds. */
const PAUSE = 50

/** The same after a failure. */
const LONG_PAUSE = 5000

const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time))

/**
 * Follows something that the core keeps for as long as the window is open. `ask` names the version that the page has, and
 * the core answers once there is a newer one, so nothing is asked while nothing happens. `onNews` gets each answer with
 * the one before it.
 */
export const useWatch = <News extends { readonly version: number }>(
  ask: (version: number) => Promise<News>,
  onNews: (news: News, last?: News) => void
) => {
  const askNow = useEffectEvent(ask)
  const tell = useEffectEvent(onNews)
  useEffect(() => {
    let isOver = false
    const watch = async () => {
      let last: News | undefined
      while (!isOver) {
        try {
          const news = await askNow(last?.version ?? 0)
          if (isOver) {
            return
          }
          tell(news, last)
          last = news
          await pause(PAUSE)
        } catch {
          await pause(LONG_PAUSE)
        }
      }
    }
    void watch()
    return () => {
      isOver = true
    }
  }, [])
}
