import type { FC } from 'react'

import { Nothing, OutlineBar } from '@components/nothing'
import styles from './activity-panel.module.css'

/** What stands in the panel until something was changed. */
export const NothingChanged: FC = () => (
  <div className={styles.empty}>
    <Nothing
      outline={
        <>
          <OutlineBar width="70%" height={8} />
          <OutlineBar width="46%" />
          <OutlineBar width="62%" height={8} />
          <OutlineBar width="38%" />
        </>
      }
      title="Nothing was changed yet"
    >
      What you and your AI apps change stands here. What an app did can be undone.
    </Nothing>
  </div>
)
