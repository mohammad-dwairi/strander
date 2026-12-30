import type { FC } from 'react'

import { Banner, Icon } from '@components/controls'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useWriting, type Writings } from '@records/item'
import { errorWords } from '@records/words'
import { Html } from './html'
import { PageLine } from './page-line'
import styles from './page-tab.module.css'

/** The most characters that the core takes, of which it says no more than that something is wrong. */
const MOST = 300_000

export interface PageFileProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  /** Leads back to the page. */
  readonly onShowPage: () => void
}

/** What a page is made of, to write in. It saves itself like any other item. */
export const PageFile: FC<PageFileProps> = ({ place, writings, onShowPage }) => {
  const { writing, failure, onRetry } = useWriting(place, writings, {
    endsHere: true
  })
  const content = writing?.draft.content
  if (content && content.kind !== 'page') {
    return null
  }
  const isTooLong = content && content.html.trim().length > MOST
  return (
    <div className={styles.file}>
      <PageLine
        icon={<Icon name="code" />}
        title="page.html"
        about="Saved by itself"
        action={{ name: 'Show page', onPress: onShowPage }}
      />
      {isTooLong ? (
        <Banner>{errorWords({ kind: 'user', code: 'page.too-large', message: '' })}</Banner>
      ) : (
        failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>
      )}
      {content && (
        <Html
          text={content.html}
          onChange={(html) => {
            const { draft } = writings.all().get(place.id) ?? writing
            writings.change(place.id, {
              ...draft,
              content: { kind: 'page', html }
            })
          }}
        />
      )}
    </div>
  )
}
