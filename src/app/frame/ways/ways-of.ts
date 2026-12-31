import type { OnScreen } from '../shown'
import type { FrameState } from '../state'
import { codeWaysOf } from './code-ways'
import { creatingOf } from './creating'
import { itemWaysOf } from './item-ways'
import { leavingOf } from './leaving'
import { projectWaysOf } from './project-ways'
import { searchingOf } from './searching'
import { sideWaysOf } from './side-ways'
import { tabWaysOf } from './tab-ways'
import { tourWaysOf } from './tour-ways'
import { workspaceWaysOf } from './workspace-ways'

/** All that a person can do in the window that leads somewhere, by what is on screen now. */
export const waysOf = (state: FrameState, onScreen: OnScreen) => {
  const leaving = leavingOf(state)
  const projectWays = projectWaysOf(state, leaving)
  const workspaceWays = workspaceWaysOf(state, leaving)
  const itemWays = itemWaysOf(state, onScreen, leaving)
  const sideWays = sideWaysOf(state, onScreen, leaving)
  return {
    ...leaving,
    ...projectWays,
    ...workspaceWays,
    ...itemWays,
    ...sideWays,
    ...tabWaysOf(state, onScreen, itemWays, projectWays.goHome),
    ...codeWaysOf(state, leaving, itemWays),
    ...creatingOf(state, itemWays, workspaceWays, sideWays.openBeside),
    ...tourWaysOf(state, itemWays),
    search: searchingOf(state)
  }
}

export type Ways = ReturnType<typeof waysOf>
