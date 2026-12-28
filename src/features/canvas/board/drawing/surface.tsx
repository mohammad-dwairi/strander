import type { FC } from 'react'

import { GRID } from '@records/canvas'
import { isMaking } from '../../controls'
import styles from '../board.module.css'
import { isElsewhere, isWriting } from '../board-elements'
import { copy } from '../clipboard/copy'
import { allowItem, dropItem } from '../clipboard/drop'
import { paste } from '../clipboard/paste'
import { pressKey } from '../keys/board-key'
import { chooseFocused } from '../keys/focus'
import { hearOfText } from '../keys/hear-of-text'
import { openMenu } from '../pointer/open-menu'
import { press } from '../pointer/press'
import { pressTwice } from '../pointer/press-twice'
import { useBoardModel } from '../state/board-model'
import { World } from './world'

/** The board itself, which hears the pointer, the keys and the clipboard. */
export const Surface: FC = () => {
  const model = useBoardModel()
  const { state } = model
  const { board, canvas, view, live, tool, isSpaceHeld } = state
  // Dots that are too near to each other to tell apart are drawn farther away.
  const spacing = GRID * view.scale * 2 ** Math.max(0, Math.ceil(Math.log2(0.6 / view.scale)))
  return (
    <div
      ref={board}
      role="group"
      aria-label="Board"
      tabIndex={0}
      data-panning={live.isPanning}
      data-tool={isSpaceHeld ? 'hand' : isMaking(tool) ? 'make' : tool}
      className={styles.board}
      style={{
        backgroundImage: canvas.background === 'plain' ? 'none' : undefined,
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundPosition: `${view.x - spacing / 2}px ${view.y - spacing / 2}px`
      }}
      onPointerDown={(event) => press(event, model)}
      // The focus and the selection of words were seen to when the pointer was pressed.
      onMouseDown={(event) => {
        if (!isElsewhere(board.current!, event) && !isWriting(event.target)) {
          event.preventDefault()
        }
      }}
      onDoubleClick={(event) => pressTwice(event, model)}
      onContextMenu={(event) => openMenu(event, state)}
      onKeyDownCapture={(event) => hearOfText(event, state)}
      onKeyDown={(event) => pressKey(event, model)}
      onFocus={(event) => chooseFocused(event, state)}
      onCopy={(event) => copy(event, model, false)}
      onCut={(event) => copy(event, model, true)}
      onPaste={(event) => paste(event, model)}
      onDragOver={allowItem}
      onDrop={(event) => dropItem(event, model)}
    >
      <World />
    </div>
  )
}
