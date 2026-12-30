import { type FC, useLayoutEffect, useRef, useState } from 'react'

import {
  alwaysStays,
  moveBy,
  type PartId,
  partNames,
  partsOf,
  putBack,
  spotOf,
  type Step,
  takeOff
} from '@records/workspace'
import styles from './board.module.css'
import { Cell } from './cell'
import { PartMenu } from './part-menu'
import type { PartViews } from './part-view'
import { Tray } from './tray'
import type { Arranged } from './use-arranged'
import { usePartDrag } from './use-part-drag'

interface BoardProps {
  readonly arranged: Arranged
  readonly views: PartViews
  readonly isArranging: boolean
  readonly onArrange: (isArranging: boolean) => void
  /** The part that goes without its title. */
  readonly untitled?: PartId
}

/** The parts of the page in the person's own rows. Those of a row share it equally. */
export const Board: FC<BoardProps> = ({ arranged, views, isArranging, onArrange, untitled }) => {
  const { board, layout, drag, change } = arranged
  const tray = useRef<HTMLDivElement>(null)
  const startDrag = usePartDrag(arranged, tray)
  const [menu, setMenu] = useState<{ readonly id: PartId; readonly x: number; readonly y: number }>()
  const [said, setSaid] = useState('')
  const shown = partsOf(layout, (id) => isArranging || views[id]?.draw !== undefined)

  /** The part that the keys moved is put elsewhere in the page, where its grip loses the focus. */
  const moving = useRef<PartId>(undefined)
  useLayoutEffect(() => {
    if (moving.current) {
      const grip = board.current?.querySelector<HTMLElement>(`[data-part="${moving.current}"] header button`)
      grip?.focus()
      grip?.scrollIntoView({ block: 'nearest' })
      moving.current = undefined
    }
  })
  const step = (id: PartId, by: Step) => {
    const next = moveBy(layout, id, by)
    if (next === layout) {
      return
    }
    moving.current = id
    const { row, at } = spotOf(next, id)
    setSaid(`${partNames[id]} is ${at + 1} of ${next.rows[row].length} in row ${row + 1} of ${next.rows.length}`)
    change(next)
  }

  return (
    <>
      <div ref={board} data-arranging={isArranging || undefined} className={styles.board}>
        {shown.map((part) => (
          <Cell
            key={part.id}
            part={part}
            view={views[part.id] ?? {}}
            isArranging={isArranging}
            isHeld={drag?.id === part.id}
            isUntitled={untitled === part.id && !isArranging}
            onDown={(event) => startDrag(event, part.id)}
            onStep={(by) => step(part.id, by)}
            onTakeOff={() => change(takeOff(layout, part.id))}
            onMenu={(event) => {
              event.preventDefault()
              // What always stays has nothing to choose while the page is arranged already.
              if (isArranging && alwaysStays(part.id)) {
                return
              }
              setMenu({ id: part.id, x: event.clientX, y: event.clientY })
            }}
          />
        ))}
        {drag?.target?.line && <span aria-hidden className={styles.line} style={drag.target.line} />}
      </div>
      {isArranging && (
        <Tray
          tray={tray}
          off={layout.off}
          drag={drag}
          onDown={(event, id) => startDrag(event, id, true)}
          onPutBack={(id) => change(putBack(layout, id))}
          onReset={() => change()}
          onDone={() => onArrange(false)}
        />
      )}
      <p role="status" className={styles.said}>
        {isArranging && said}
      </p>
      {menu && (
        <PartMenu
          id={menu.id}
          at={menu}
          onTakeOff={() => change(takeOff(layout, menu.id))}
          onArrange={isArranging ? undefined : () => onArrange(true)}
          onClose={() => setMenu(undefined)}
        />
      )}
    </>
  )
}
