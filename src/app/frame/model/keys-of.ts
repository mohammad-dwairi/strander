import { type KeyActions, workspaceActions } from '@components/keymap'
import type { FrameModel } from './frame-model'

/** What the keys do in the tabs, as far as there are any. */
const tabKeys = ({ state, onScreen, ways }: Omit<FrameModel, 'isCovered'>): KeyActions => {
  const { at } = state.places
  const { sides, openId } = onScreen
  const { isOwnHome, isSplit, otherSide } = sides
  return {
    // Home has no tabs, and where none can be closed the key closes the window.
    ...(!isOwnHome && {
      nextTab: () => ways.stepTab(1),
      previousTab: () => ways.stepTab(-1)
    }),
    ...((state.records.project || openId) && {
      openWindow: () => state.tasks.openWindow({ tabId: openId ?? null })
    }),
    ...(openId ? { closeTab: () => ways.closeItem(openId) } : isSplit && { closeTab: () => ways.closeSide(at) }),
    ...(!isOwnHome && ways.reopenTab && { reopenTab: () => ways.reopenTab?.() }),
    ...(openId && {
      splitTab: () => ways.openBeside(openId),
      ...(ways.canMoveAcross && { moveTab: () => ways.moveAcross(openId, at) })
    }),
    ...(isSplit && {
      otherSide: () => {
        ways.goToSide(otherSide)
        state.focus.writeIn(otherSide)
      },
      closeSplit: () => ways.closeSide(otherSide)
    })
  }
}

/** What the keys do in an open project alone. */
const projectKeys = ({ state, ways }: Omit<FrameModel, 'isCovered'>): KeyActions => {
  const { records, code, panels } = state
  const { project } = records
  return {
    ...(project && {
      closeProject: () => ways.closeProject(project.id),
      showLinkedFolders: () => panels.switchLeft('linked folders'),
      showTrackers: () => panels.switchLeft('trackers'),
      showCode: () => panels.switchLeft('code')
    }),
    ...(project &&
      code.git.data && {
        showCommit: () => panels.switchLeft('commit'),
        commit: () => panels.showLeft('commit'),
        showPullRequests: () => panels.switchLeft('pull requests'),
        showGit: panels.switchGit
      })
  }
}

/** What the keys do in the window, by what is on screen. */
export const keysOf = (model: Omit<FrameModel, 'isCovered'>): KeyActions => {
  const { state, onScreen, ways } = model
  const { panels, asks, terminals } = state
  const others = state.workspaces.filter(({ isPersonal }) => !isPersonal)
  const { sides, blocked, agents, versions, areDetailsShown } = onScreen
  const { item, tracker } = sides.used
  return {
    searchAll: () => ways.search('all'),
    findFile: () => ways.search('files'),
    findInCode: () => ways.search('lines'),
    back: () => ways.step(-1),
    forward: () => ways.step(1),
    home: () => ways.goToHome(),
    ...Object.fromEntries(
      workspaceActions.map((action, at) => [action, others[at] && (() => ways.goToWorkspace(others[at].id))])
    ),
    new: () => {
      if (tracker.onNew) {
        return void tracker.onNew()
      }
      panels.showLeft('contents')
      asks.setNewOpen(true)
    },
    newScratch: () => {
      if (!blocked.includes('scratch')) {
        ways.createScratch()
      }
    },
    settings: () => asks.setSettingsOpen(true),
    keymap: () => asks.setDialog('keymap'),
    nextProject: () => ways.stepProject(1),
    previousProject: () => ways.stepProject(-1),
    showContents: () => panels.switchLeft('contents'),
    showTerminal: () => (terminals.hasFocus() ? terminals.hide() : terminals.show()),
    hidePanels: () =>
      panels.switchAll({
        isOwnHome: sides.isOwnHome,
        hasDetails: sides.detailed !== undefined,
        areDetailsShown,
        isActivityThere: Boolean(agents.panel),
        areVersionsThere: Boolean(versions.panel)
      }),
    ...tabKeys(model),
    ...((item?.kind === 'document' || item?.kind === 'tour') && { present: () => ways.present(item.id) }),
    ...projectKeys(model)
  }
}
