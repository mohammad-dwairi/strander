import { type FC, useEffect, useEffectEvent, useRef } from 'react'

import { useProjectColour } from '@components/appearance'
import type { CommandError } from '@ipc/types/command-error'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { PagePlace } from '@ipc/types/page-place'
import { placePage, stopPage, useRunPage } from '@records/page'
import { PageFrame, useIsPageLight } from '../frame'
import styles from './page-tab.module.css'

export interface RunningPageProps {
  readonly place: ItemOfPlace
  readonly title: string
  readonly revision: number
  readonly isTurned?: boolean
  /** Called when its code could not be started. */
  readonly onFail: (error: CommandError) => void
}

const placeOf = (element: Element): PagePlace => {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x, y, width, height }
}

/** How many spots of each side are looked at, to see whether something is above the page. */
const SPOTS = 6

/** How far from the edges the outer ones are. In the round corners of the panel is what lies behind it. */
const INSET = 12

/** Whether nothing of the window is above an element: a menu, a dialog, or whatever comes. */
const isFree = (element: Element) => {
  if (element.closest("[inert], [aria-hidden='true']")) {
    return false
  }
  const { x, y, width, height } = placeOf(element)
  for (let across = 0; across < SPOTS; across++) {
    for (let down = 0; down < SPOTS; down++) {
      const found = document.elementFromPoint(
        x + INSET + ((width - 2 * INSET) * across) / (SPOTS - 1),
        y + INSET + ((height - 2 * INSET) * down) / (SPOTS - 1)
      )
      if (!element.contains(found)) {
        return false
      }
    }
  }
  return true
}

/**
 * A page of HTML while its code runs. The code is in a view of its own, `src-tauri/src/html_pages/run`, which the system draws above
 * the whole window. So it is hidden while anything of Strander is above the page, and the sealed page below it is seen then.
 */
export const RunningPage: FC<RunningPageProps> = ({ place, title, revision, isTurned, onFail }) => {
  const isLight = useIsPageLight(isTurned)
  const project = useProjectColour() ?? null
  const at = useRef<HTMLDivElement>(null)
  const { mutateAsync: run } = useRunPage()
  const start = useEffectEvent((element: Element) =>
    run({ ...place, revision, isLight, project, place: placeOf(element) })
  )

  const fail = useEffectEvent(onFail)

  useEffect(() => {
    const element = at.current!
    let frame = 0
    let isOver = false
    let last = JSON.stringify(placeOf(element))
    // The next place is said once the one before was taken, so that nothing piles up while a panel is dragged.
    const follow = async () => {
      const now = isFree(element) ? placeOf(element) : null
      const said = JSON.stringify(now)
      if (said !== last) {
        last = said
        await placePage(now).catch(() => undefined)
      }
      if (!isOver) {
        frame = requestAnimationFrame(() => void follow())
      }
    }
    start(element).then(
      () => !isOver && void follow(),
      (error: CommandError) => !isOver && fail(error)
    )
    return () => {
      isOver = true
      cancelAnimationFrame(frame)
      stopPage().catch(() => undefined)
    }
  }, [place.id, revision, isLight, project])

  return (
    <div ref={at} className={styles.running}>
      <PageFrame place={place} title={title} revision={revision} isTurned={isTurned} />
    </div>
  )
}
