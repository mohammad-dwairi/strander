import type { FC } from 'react'

import styles from './board.module.css'
import type { BoardProps } from './board-props'
import { doingOf } from './doing/doing-of'
import { Bars } from './drawing/bars'
import { Messages } from './drawing/messages'
import { Overlays } from './drawing/overlays'
import { Surface } from './drawing/surface'
import { pressToolKey } from './keys/tool-key'
import { useHeldKeys } from './keys/use-held-keys'
import { BoardContext } from './state/board-model'
import { useBoardState } from './state/use-board-state'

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
