import type { FC } from 'react'

import { useLook } from '@components/appearance'
import { Banner } from '@components/controls'
import { Markdown } from '@components/markdown'
import { pageStyles } from '@features/items'
import type { OneDocument } from '@ipc/types/one-document'
import { lookOf, type Writings } from '@records/item'
import { useOpenWriting } from '@records/saving'
import { type Looking, useVersions, useVersionText, versionName } from '@records/version'
import { errorWords } from '@records/words'
import { Compared } from './compared'
import styles from './version-page.module.css'

export interface VersionPageProps {
  readonly document: OneDocument
  readonly title: string
  readonly looking: Looking
  readonly writings: Writings
}

/** A version of a document in the place of its text, with what changed in it since another one. */
export const VersionPage: FC<VersionPageProps> = ({ document, title, looking, writings }) => {
  const { number, beside, areSides } = looking
  const { data: list, error } = useVersions(document)
  const find = (number: Looking['beside']) => list?.versions.find((version) => version.number === number)
  const own = useVersionText(document, find(number))
  const other = useVersionText(document, find(beside))
  const content = useOpenWriting(writings, document.id)?.draft.content
  const { hasTexture, width } = useLook(content && lookOf(content))
  const failure = error ?? own.error ?? other.error

  const compared = () => {
    if (own.data === undefined) {
      return null
    }
    if (beside === 'nothing') {
      return <Markdown text={own.data} level={2} />
    }
    const said = beside === 'now' ? content?.kind === 'document' && content.text : other.data
    if (typeof said !== 'string') {
      return null
    }
    const isLater = beside === 'now' || beside > number
    const [it, that] = [versionName(number), beside === 'now' ? 'Now' : versionName(beside)]
    return (
      <Compared
        texts={isLater ? [own.data, said] : [said, own.data]}
        names={isLater ? [it, that] : [that, it]}
        areSides={areSides}
      />
    )
  }

  return (
    <div data-texture={hasTexture || undefined} className={pageStyles.ground}>
      <article
        aria-label={`${versionName(number)} of ${title}`}
        data-width={areSides && beside !== 'nothing' ? 'full' : width}
        className={`${pageStyles.page} ${styles.page}`}
      >
        <h1 className={pageStyles.title}>{title}</h1>
        {failure && <Banner>{errorWords(failure)}</Banner>}
        {list && !find(number) && (
          <p className={styles.same}>This version is gone. The app took back what it changed.</p>
        )}
        {compared()}
      </article>
    </div>
  )
}
