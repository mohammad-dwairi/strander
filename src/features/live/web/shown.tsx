import type { FC } from 'react'

import type { CommandError } from '@ipc/types/command-error'
import type { LinkPreview } from '@ipc/types/link-preview'
import { errorWords, exactMoment } from '@records/words'
import styles from '../live.module.css'
import { Picture } from './picture'

export interface ShownProps {
  readonly preview: LinkPreview
  /** What stands above it already. */
  readonly title: string
  readonly isPending: boolean
  /** Why the site showed nothing newer. */
  readonly error: CommandError | null
}

/** What a page showed when its site was asked, and when that was. */
export const Shown: FC<ShownProps> = ({ preview, title, isPending, error }) => {
  const { summary, picture, readAt } = preview
  const state = isPending ? 'Getting the preview…' : `As it was on ${exactMoment(readAt)}`
  return (
    <>
      <div className={styles.page}>
        <div className={styles.said}>
          {preview.title && preview.title !== title && <p className={styles.words}>{preview.title}</p>}
          {summary && <p className={styles.words}>{summary}</p>}
          {!summary && !picture && <p className={styles.words}>The page says no more of itself.</p>}
        </div>
        {picture && <Picture bytes={picture} />}
      </div>
      {error && (
        <p role="alert" className={styles.problem}>
          {errorWords(error)}
        </p>
      )}
      <p className={styles.rest}>{state}</p>
    </>
  )
}
