import type { FC } from 'react'

import { ChangesPage, FilePage } from '@features/code'
import { CommitFilePage, WorktreeFilePage } from '@features/git'
import { TourItems } from '@features/tours'
import { changesTabId, codeTabId } from '@records/codebase'
import { latest } from '@records/item'
import { useFrameModel } from '../../model'
import type { PageSideProps } from '../page-side'
import { usePageSide } from '../use-page-side'

/** The file of a codebase that a side of the page shows, or what was changed in it. */
export const OpenFile: FC<PageSideProps> = ({ side }) => {
  const { state, ways } = useFrameModel()
  const { codeFiles, records, tasks } = state
  const { itemId, file, filePlace } = usePageSide(side).shown
  if (!itemId || !file || !filePlace) {
    return null
  }
  const { path, commit, worktree } = file
  const shown = { codebase: filePlace, path }
  if (commit) {
    return <CommitFilePage key={itemId} {...shown} commit={commit} />
  }
  if (worktree) {
    return <WorktreeFilePage key={itemId} {...shown} worktree={worktree} />
  }
  if (file.isChanges) {
    return <ChangesPage key={itemId} {...shown} files={codeFiles} onOpen={() => ways.openHere(codeTabId(file))} />
  }
  return (
    <FilePage
      key={itemId}
      {...shown}
      files={codeFiles}
      onShowDiff={() => ways.openHere(changesTabId(file))}
      onShowCommit={(commit) => ways.showCommit(filePlace.id, commit)}
      forLines={(code) => (
        <TourItems
          tours={latest(records.itemList.filter(({ kind }) => kind === 'tour'))}
          onAdd={(tour) => void ways.addToTour(tour, code)}
          onNew={() => ways.newTourOf(code)}
        />
      )}
      onOpenIn={(app) => tasks.inApp.mutate({ id: itemId, app })}
    />
  )
}
