import { type FC, type ReactNode, useSyncExternalStore } from 'react'

import type { ShownDrag } from './shown-drag'
import styles from './use-ticket-drag.module.css'

interface DragOverProps {
  readonly shown: ShownDrag
  readonly drawn?: (id: string) => ReactNode
}

/** What is drawn over the page while a ticket is dragged: itself or its name at the pointer, and where it would go. */
export const DragOver: FC<DragOverProps> = ({ shown, drawn }) => {
  const drag = useSyncExternalStore(shown.subscribe, shown.get)
  if (!drag) {
    return null
  }
  const { id, name, x, y, grab, target, line } = drag
  return (
    <div aria-hidden inert className={styles.over}>
      {target && <div className={styles.target} style={target} />}
      {line && <div className={styles.line} style={line} />}
      {drawn ? (
        <div className={styles.lifted} style={{ left: x - grab.x, top: y - grab.y, width: grab.width }}>
          {drawn(id)}
        </div>
      ) : (
        <div className={styles.name} style={{ left: x, top: y }}>
          {name}
        </div>
      )}
    </div>
  )
}
