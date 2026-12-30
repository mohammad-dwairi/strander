import type { FC } from 'react'

import { Nothing, OutlineBar } from '@components/nothing'
import styles from './trackers-panel.module.css'

/** What stands under the trackers while the one on screen has no epic. */
export const NoEpics: FC<{ readonly onNew: () => void }> = ({ onNew }) => (
  <div className={styles.none}>
    <Nothing
      outline={
        <div className={styles.oneEpic}>
          <OutlineBar width="12px" height={12} />
          <div className={styles.bars}>
            <OutlineBar width="60%" />
            <OutlineBar width="100%" height={4} />
          </div>
        </div>
      }
      title="No epics yet"
      action={{ name: 'New epic', onPress: onNew }}
    >
      An epic holds items that work toward one thing, and shows how far they are.
    </Nothing>
  </div>
)
