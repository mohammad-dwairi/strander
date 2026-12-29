import { type FC, useId, useState, useSyncExternalStore } from 'react'

import { Banner } from '@components/controls'
import { createListeners } from '@components/listeners'
import { useItem } from '@records/item'
import { errorWords } from '@records/words'
import { PageFrame } from '../frame'
import type { PageTabProps } from './page-tab'
import styles from './page-tab.module.css'
import { RunBar } from './run-bar'
import { RunningPage } from './running-page'

/** The tab whose page runs. There is one at most, and the same page can be on both sides. */
let runner: string | undefined

const { subscribe, tell } = createListeners()

const letRun = (id: string) => {
  runner = id
  tell()
}

/** Whether there is code in a page, which decides alone whether it can be asked for: what runs is the core's to say. */
const hasCode = (html: string) => /<script\b/i.test(html)

/** Code in the page runs only when the person says so, until they leave the page, also for its file. */
export const FinishedPage: FC<Pick<PageTabProps, 'place'>> = ({ place }) => {
  const { data: item, error, refetch } = useItem(place)
  const content = item?.details.content
  const html = content?.kind === 'page' ? content.html : undefined
  // What the person saw when they pressed "Run". Whoever changes it, such as an AI app, starts nothing by that.
  const [started, setStarted] = useState<string>()
  const id = useId()
  const isTurn = useSyncExternalStore(subscribe, () => runner === id)
  const isRunning = started !== undefined && started === html && isTurn
  // Also when it is changed back.
  if (started !== undefined && !isRunning) {
    setStarted(undefined)
  }
  const Shown = isRunning ? RunningPage : PageFrame
  return (
    <article className={styles.page}>
      {error && <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>}
      {item && content?.kind === 'page' && (
        <>
          {hasCode(content.html) && (
            <RunBar
              isRunning={isRunning}
              onRun={() => {
                letRun(id)
                setStarted(html)
              }}
              onStop={() => setStarted(undefined)}
            />
          )}
          <div className={styles.shown}>
            <Shown place={place} title={item.details.title} revision={item.revision} />
          </div>
        </>
      )}
    </article>
  )
}
