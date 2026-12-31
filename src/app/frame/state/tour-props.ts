import { codebaseName, codeTabAt } from '@records/codebase'
import type { FrameState } from './use-frame-state'

/** What a tour gets of the window, wherever that shows it: the step that it is at, and whether it is written. */
export const tourPropsOf = ({ tourSteps, places, code, writings }: FrameState, id: string) => ({
  writings,
  at: tourSteps.at(id),
  onGo: (step: number) => tourSteps.goTo(id, step),
  isWritten: tourSteps.isWritten(id),
  onWrite: (isWritten: boolean) => tourSteps.write(id, isWritten),
  /** The files of codebases that have a tab, named as in a tour. */
  openFiles: places.tabs.flatMap((tab) => {
    const file = codeTabAt(tab)
    const codebase = file && code.codebaseOf(tab)
    return codebase ? [`${codebaseName(codebase)}/${file.path}`] : []
  })
})
