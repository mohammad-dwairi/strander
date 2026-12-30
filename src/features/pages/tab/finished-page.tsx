import type { FC } from 'react'

import { Banner } from '@components/controls'
import { useItem } from '@records/item'
import { errorWords } from '@records/words'
import { PageFrame } from '../frame'
import type { PageTabProps } from './page-tab'
import styles from './page-tab.module.css'
import { RunBar } from './run-bar'
import { RunningPage } from './running-page'
import { useRun } from './use-run'

/** Whether there is code in a page, which decides alone whether it can be asked for: what runs is the core's to say. */
const hasCode = (html: string) => /<script\b/i.test(html)

/** Code in the page runs only when the person says so, until they leave the page, also for its file. */
export const FinishedPage: FC<Pick<PageTabProps, 'place' | 'isTurned'>> = ({ place, isTurned }) => {
  const { data: item, error, refetch } = useItem(place)
  const content = item?.details.content
  const html = content?.kind === 'page' ? content.html : undefined
  const { run, onRun, onStop, onFail } = useRun(html)
  const shown = item && { place, isTurned, title: item.details.title, revision: item.revision }
  return (
    <article className={styles.page}>
      {error && <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>}
      {shown && html !== undefined && (
        <>
          {hasCode(html) && <RunBar place={place} run={run} onRun={onRun} onStop={onStop} />}
          <div className={styles.shown}>
            {run === 'running' ? <RunningPage {...shown} onFail={onFail} /> : <PageFrame {...shown} />}
          </div>
        </>
      )}
    </article>
  )
}
