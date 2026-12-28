import { isPlainFile } from '@records/codebase'
import type { FrameState } from '../state/use-frame-state'

export type Leaving = ReturnType<typeof leavingOf>

/** What is done before the person goes elsewhere. */
export const leavingOf = ({ places, scroll, code, writings, codeFiles, tasks }: FrameState) => {
  const file = code.fileAt(places.itemId)
  /** The line of the cursor in the file on screen. */
  const lineHere = () =>
    places.itemId && file && isPlainFile(file) ? codeFiles.all().get(places.itemId)?.editor?.line() : undefined
  /** Keeps where the person is in what is on screen, for when they come back. */
  const keepSpot = () => {
    places.keepLine(lineHere())
    scroll.keepScroll()
  }
  return {
    lineHere,
    keepSpot,
    /** What is written is saved, and ends, wherever the person goes. */
    leave: () => {
      writings.end()
      tasks.reset()
      keepSpot()
    }
  }
}
