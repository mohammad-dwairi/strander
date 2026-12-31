import type { LinkedPlace } from '@app/document'
import {
  changesTabId,
  type CodePlace,
  codeTabId,
  commitTabId,
  isWithin,
  movedPath,
  ownFileAt,
  type PlaceOfWorktree,
  worktreeTabId
} from '@records/codebase'
import { folderTabId } from '@records/linked-folder'
import type { FrameState } from '../state'
import type { ItemWays } from './item-ways'
import type { Leaving } from './leaving'

/** The ways to the files of a codebase, and what becomes of their tabs when they move or go. */
export const codeWaysOf = (state: FrameState, { keepSpot }: Leaving, { openItem, openHere }: ItemWays) => {
  const { workspace, places, records, code, codeAsks, panels, codeFiles } = state
  const { codebase } = code
  const { project } = records
  /** Opens a tab for a file of the codebase that is open. */
  const openIn = (tabId: (place: CodePlace) => string, path: string) =>
    codebase && openHere(tabId({ codebaseId: codebase.id, path }))
  /** Closes the tabs of what is not there any more, and goes along with what comes on screen by that. */
  const closeGone = (isGone: (id?: string) => boolean) => {
    keepSpot()
    code.follow(places.closeGone(isGone))
  }
  return {
    closeGone,
    openFile: (path: string) => openIn(codeTabId, path),
    openChanges: (path: string) => openIn(changesTabId, path),
    openCommitFile: (commit: string, path: string) => openIn((place) => commitTabId(place, commit), path),
    openWorktreeFile: (worktree: PlaceOfWorktree, path: string) =>
      openIn((place) => worktreeTabId(place, worktree), path),
    /** Opens a file that a text leads to, with the cursor in the line that it names. */
    openLinkedFile: ({ root: { id, isCodebase }, path }: LinkedPlace, line?: number) => {
      if (!project) {
        return
      }
      openItem(isCodebase ? codeTabId({ codebaseId: id, path }) : folderTabId({ folderId: id, path }), project.id)
      if (line) {
        const place = { workspaceId: workspace.id, projectId: project.id, id }
        void codeFiles.goTo(place, path, { line, at: [0, 0] })
      }
    },
    /** Shows what a commit says and did, in the panel of Git. */
    showCommit: (codebaseId: string, commit: string) => {
      code.open(codebaseId)
      codeAsks.showInHistory(codebaseId, commit)
      panels.showGit()
    },
    /** Follows a file or a folder of a codebase that has another way now, with its tabs and the folders that are open. */
    moveCode: (codebaseId: string, from: string, to: string) => {
      places.renameItems((id) => {
        const tab = ownFileAt(id, codebaseId)
        if (!tab) {
          return id
        }
        const moved = { codebaseId, path: movedPath(tab.path, from, to) }
        return tab.isChanges ? changesTabId(moved) : codeTabId(moved)
      })
      codeFiles.dropFiles(codebaseId, (path) => isWithin(path, from))
      codeAsks.changeFolders(codebaseId, (open) => new Set([...open].map((path) => movedPath(path, from, to))))
      codeAsks.setNewEntry({ path: to })
    },
    /** Closes what is open of files and folders that went to the Trash. */
    forgetCode: (codebaseId: string, gone: readonly string[]) => {
      const isGone = (path: string) => gone.some((entry) => isWithin(path, entry))
      closeGone((id) => {
        const tab = ownFileAt(id, codebaseId)
        return tab !== undefined && isGone(tab.path)
      })
      codeFiles.dropFiles(codebaseId, isGone)
      codeAsks.changeFolders(codebaseId, (open) => new Set([...open].filter((path) => !isGone(path))))
    }
  }
}
