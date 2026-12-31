import { type EditorState, NodeSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { type FC, type PointerEvent, useRef, useState } from 'react'

import { Icon } from '@components/controls'
import { moveTo, writeInBlock } from '../../commands'
import styles from '../../editor.module.css'
import type { Level } from '../../kinds'
import type { Unit } from '../../schema'
import { focusText } from '../../view'
import { BlockMenu } from './block-menu'
import { dragBlock, type DropLine } from './drag-block'
import { useUnitBeside } from './use-unit-beside'

export interface BlockHandleProps {
  readonly view: EditorView
  readonly state: EditorState
  readonly level: Level
}

/**
 * The handle beside the block that the pointer is on: a drag moves the block, and a press opens what else can be done
 * with it. By the keyboard Escape selects a block, and the keys for it move it.
 */
export const BlockHandle: FC<BlockHandleProps> = ({ view, state, level }) => {
  const handle = useRef<HTMLButtonElement>(null)
  const [isOpen, setOpen] = useState(false)
  const [line, setLine] = useState<DropLine>()
  // The menu is over the page, and is about the block that it was opened for.
  const { beside, forget } = useUnitBeside(view, state, isOpen)

  /** Shows which block it is about. */
  const select = ({ at }: Unit) => {
    const { doc, tr } = view.state
    view.dispatch(tr.setSelection(NodeSelection.create(doc, at)))
  }
  /** Goes on writing in the block, which stays selected only when it holds no words. */
  const goOn = () => {
    writeInBlock(view.state, view.dispatch)
    focusText(view)
  }
  const open = (unit: Unit) => {
    select(unit)
    setOpen(true)
  }

  // A change from elsewhere can take the block away, and its menu with it.
  if (isOpen && !beside) {
    setOpen(false)
  }
  if (!beside) {
    return null
  }
  const { unit, top } = beside
  const startDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) {
      return
    }
    dragBlock(event, view, unit, {
      onStart: () => select(unit),
      onLine: setLine,
      onPress: () => open(unit),
      onEnd: (gap) => {
        forget()
        if (gap) {
          view.dispatch(moveTo(view.state, unit, gap.at))
        }
        goOn()
      }
    })
  }
  return (
    <>
      <button
        ref={handle}
        type="button"
        // The keyboard has keys of its own for all of it.
        tabIndex={-1}
        aria-label="Move or change this block"
        className={styles.handle}
        style={{ top }}
        data-dragged={line !== undefined || undefined}
        onPointerDown={startDrag}
        // The focus stays in the text.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          // A press by assistive technology has no pointer.
          if (event.detail === 0) {
            open(unit)
          }
        }}
      >
        <Icon name="grip" />
      </button>
      {line && <div className={styles.line} style={line} />}
      <BlockMenu
        view={view}
        level={level}
        unit={unit}
        triggerRef={handle}
        isOpen={isOpen}
        onClose={() => {
          setOpen(false)
          goOn()
        }}
        onHide={() => setOpen(false)}
      />
    </>
  )
}
