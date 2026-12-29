import { type FC, useLayoutEffect, useRef, useState } from 'react'

import { moveTo, type PageLayout, type PartId, partNames, putBack, resize, takeOff } from '@records/workspace'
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

/** The parts of the page in the person's own order, each as large as they want it. */
export const Board: FC<BoardProps> = ({ arranged, views, isArranging, onArrange, untitled }) => {
  const { board, layout, drag, change } = arranged
  const tray = useRef<HTMLDivElement>(null)
  const startDrag = usePartDrag(arranged, tray)
  const [menu, setMenu] = useState<{ readonly id: PartId; readonly x: number; readonly y: number }>()
  const [said, setSaid] = useState('')
  const ofMenu = layout.parts.find(({ id }) => id === menu?.id)
  const shown = layout.parts.filter(({ id }) => isArranging || views[id]?.draw)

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
  const step = (id: PartId, by: 1 | -1) => {
    const to = layout.parts.findIndex((part) => part.id === id) + by
    if (to < 0 || to >= layout.parts.length) {
      return
    }
    moving.current = id
    setSaid(`${partNames[id]} is ${to + 1} of ${layout.parts.length}`)
    change(moveTo(layout, id, to))
  }
  const changeTo = (how: (layout: PageLayout) => PageLayout) => () => change(how(layout))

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
            onSize={(size) => change(resize(layout, part.id, size))}
            onTakeOff={changeTo((layout) => takeOff(layout, part.id))}
            onMenu={(event) => {
              event.preventDefault()
              setMenu({ id: part.id, x: event.clientX, y: event.clientY })
            }}
          />
        ))}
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
      {menu && ofMenu && (
        <PartMenu
          part={ofMenu}
          at={menu}
          onSize={(size) => change(resize(layout, menu.id, size))}
          onTakeOff={changeTo((layout) => takeOff(layout, menu.id))}
          onArrange={isArranging ? undefined : () => onArrange(true)}
          onClose={() => setMenu(undefined)}
        />
      )}
    </>
  )
}
