import type { FC } from 'react'

import { Button, IconButton } from '@components/controls'
import type { OneDocument } from '@ipc/types/one-document'
import { type News, useVersionText, versionName } from '@records/version'
import { authorsOf } from './authors-of'
import { HowMany } from './how-many'
import styles from './line.module.css'

export interface NewsLineProps {
  readonly document: OneDocument
  readonly news: News
  readonly isBusy: boolean
  readonly onSee: () => void
  readonly onGoBack: () => void
  /** Puts it away: the person knows. */
  readonly onDismiss: () => void
}

/** Says above a document what an app changed in it since the person looked last. */
export const NewsLine: FC<NewsLineProps> = ({ document, news, isBusy, onSee, onGoBack, onDismiss }) => {
  const { first, last, known } = news
  const { data: before } = useVersionText(document, known)
  const { data: after } = useVersionText(document, last)
  const name = first === last ? versionName(last.number) : `Versions ${first.number} to ${last.number}`
  return (
    <div role="status" className={styles.line}>
      <p className={styles.words}>
        <strong className={styles.name}>{name}</strong> by {authorsOf(news)}
        {before !== undefined && after !== undefined && <HowMany before={before} after={after} />}
      </p>
      <Button onPress={onSee}>See changes</Button>
      <Button kind="quiet" isDisabled={isBusy} onPress={onGoBack}>
        {`Back to version ${known.number}`}
      </Button>
      <IconButton icon="close" label="Dismiss" onPress={onDismiss} />
    </div>
  )
}
