import { isOfCode, type SearchKind } from '@features/search'
import type { FrameState } from '../state/use-frame-state'

/** Looks for something, or shows where code is linked when it is in that and there is none. */
export const searchingOf =
  ({ records, code, panels, tasks, asks }: FrameState) =>
  (kind: SearchKind) => {
    if (isOfCode(kind)) {
      if (!records.project) {
        return
      }
      if (!code.codebase) {
        return panels.showLeft('code')
      }
    }
    // What is typed is found too.
    tasks.saveAll()
    asks.setSearchFor(kind)
  }
