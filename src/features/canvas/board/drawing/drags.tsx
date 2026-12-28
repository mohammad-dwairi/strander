import type { FC } from 'react'

import styles from '../board.module.css'
import { useBoardModel } from '../state/board-model'

/** What only a drag shows: the frame that is drawn, and the lines on which the edges of nodes meet. */
export const Drags: FC = () => {
  const { frame, guides } = useBoardModel().state.live
  return (
    <>
      {frame && (
        <div
          className={styles.frame}
          style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
        />
      )}
      {guides?.map(({ axis, at, from, to }) => (
        <div
          key={axis}
          className={styles.guide}
          data-axis={axis}
          style={axis === 'x' ? { left: at, top: from, height: to - from } : { top: at, left: from, width: to - from }}
        />
      ))}
    </>
  )
}
