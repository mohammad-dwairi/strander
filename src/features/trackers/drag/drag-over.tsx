import { type FC, useSyncExternalStore } from 'react'

import type { ShownDrag } from './shown-drag'
import styles from './use-ticket-drag.module.css'

interface DragOverProps {
  readonly shown: ShownDrag
}

/** What is drawn over the page while a ticket is dragged: its name at the pointer, and where it would go. */
export const DragOver: FC<DragOverProps> = ({ shown }) => {
  const drag = useSyncExternalStore(shown.subscribe, shown.get)
  return (
    drag && (
      <div aria-hidden className={styles.over}>
        {drag.target && <div className={styles.target} style={drag.target} />}
        {drag.line && <div className={styles.line} style={drag.line} />}
        <div className={styles.name} style={{ left: drag.x, top: drag.y }}>
          {drag.name}
        </div>
      </div>
    )
  )
}
