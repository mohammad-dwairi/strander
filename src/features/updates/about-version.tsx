import type { FC } from 'react'

import { Banner } from '@components/controls'
import { Markdown } from '@components/markdown'
import type { NewVersion } from '@ipc/types/new-version'
import styles from './update-dialog.module.css'

/** What stands in the dialog about a version that is there: a warning when it begins with nothing, and what is new in it. */
export const AboutVersion: FC<NewVersion> = ({ notes, startsEmpty }) => (
  <>
    {startsEmpty && (
      <Banner kind="waiting" title="This version starts empty">
        It keeps your data in another way, and doesn’t show what you have now. Your current data stays on this Mac, set
        aside in Strander’s folder.
      </Banner>
    )}
    {notes && (
      <div role="region" aria-label="What’s new" tabIndex={0} className={styles.notes}>
        <Markdown text={notes} level={3} />
      </div>
    )}
  </>
)
