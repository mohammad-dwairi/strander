import type { FC } from 'react'

import styles from './board.module.css'
import type { BoardProps } from './board-props'
import { doingOf } from './doing'
import { Bars } from './drawing'
import { Messages } from './drawing'
import { Overlays } from './drawing'
import { Surface } from './drawing'
import { pressToolKey } from './keys'
import { useHeldKeys } from './keys'
import { BoardContext } from './state'
import { useBoardState } from './state'

/**
 * A board without edges, with cards, groups around them and lines between them. The pointer and the keys do on it what
 * they do on a canvas of Obsidian.
 */
export const Board: FC<BoardProps> = (props) => {
  const state = useBoardState(props)
  const model = { state, doing: doingOf(state) }
  useHeldKeys(state)
  return (
    <BoardContext value={model}>
      <div className={styles.around} data-keys="canvas" onKeyDown={(event) => pressToolKey(event, model)}>
        <Surface />
        <Messages />
        <Bars />
        <Overlays />
      </div>
    </BoardContext>
  )
}
