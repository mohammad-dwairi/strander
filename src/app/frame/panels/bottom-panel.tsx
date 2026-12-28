import type { FC } from 'react'

import { HistoryPanel } from '@features/git'
import { TerminalPanel } from '@features/terminal'
import { wholeHistory } from '@records/git'
import { useFrameModel } from '../model/frame-model'

/** The panel at the bottom, where the terminal and Git take turns. */
export const BottomPanel: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { panels, code, codeAsks, codeFiles, now, terminals } = state
  const { codebase, place } = code
  if (panels.isTerminalShown) {
    return <TerminalPanel terminals={terminals} />
  }
  if (!panels.isGitShown || !place) {
    return null
  }
  return (
    <HistoryPanel
      key={place.id}
      codebase={place}
      readsWorktrees={codebase?.readsWorktrees ?? false}
      files={codeFiles}
      view={codeAsks.histories[place.id] ?? wholeHistory}
      onView={(view) => codeAsks.setHistory(place.id, view)}
      now={now}
      onOpen={ways.openCommitFile}
      onOpenInWorktree={ways.openWorktreeFile}
      onCreatePull={onScreen.pulls.offer?.onCreate}
      onHide={() => panels.setGitOpen(false)}
    />
  )
}
