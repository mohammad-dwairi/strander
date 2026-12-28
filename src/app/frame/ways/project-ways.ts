import { codeTabAt } from '@records/codebase'
import type { FrameState } from '../state/use-frame-state'
import type { Leaving } from './leaving'

/** The ways to a project and to Home, and those back and forward. */
export const projectWaysOf = (state: FrameState, { leave }: Leaving) => {
  const { workspace, places, scroll, records, code, codeFiles } = state
  const { project, openProjects, visit } = records
  const goTo = (id?: string) => {
    // Its own tab leads nowhere else, so what is written in it goes on.
    if (id === places.projectId) {
      return
    }
    leave()
    if (id) {
      visit(id)
    }
    places.goTo(id)
  }
  return {
    goTo,
    goHome: () => {
      leave()
      places.goHome()
    },
    /** Goes back or forward to where the person was. */
    step: (by: -1 | 1) => {
      const to = by < 0 ? places.back : places.forward
      if (!to) {
        return
      }
      const { projectId, itemId, line } = to
      leave()
      if (projectId && projectId !== places.projectId) {
        visit(projectId)
      }
      scroll.comeBackTo(to, projectId === places.projectId ? places.sideFor(itemId) : 0)
      places.step(by)
      const file = codeTabAt(itemId)
      if (!file || !itemId || !projectId) {
        return
      }
      code.open(file.codebaseId, projectId)
      // The cursor is where it was, unless the person went on to another line or closed the file.
      if (line && codeFiles.all().get(itemId)?.editor?.line() !== line) {
        const place = { workspaceId: workspace.id, projectId, id: file.codebaseId }
        void codeFiles.goTo(place, file.path, { line, at: [0, 0] })
      }
    },
    closeProject: (id: string) => {
      // What is written in the one on screen goes on when another is closed.
      if (id !== project?.id) {
        return void places.closeProject(id)
      }
      leave()
      const next = places.closeProject(id)
      if (next) {
        visit(next)
      }
    },
    /** Goes to the tab beside that of the open project, around the ends. Home has no tab, and is before the first. */
    stepProject: (by: -1 | 1) => {
      if (openProjects.length === 0) {
        return
      }
      const at = openProjects.findIndex(({ id }) => id === project?.id)
      const next = at < 0 && by < 0 ? -1 : (at + by) % openProjects.length
      goTo(openProjects.at(next)!.id)
    }
  }
}
