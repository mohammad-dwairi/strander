import type { FC } from 'react'

import { Failure } from '@app/shell'
import { useFrameModel } from '../model'
import type { PageSideProps } from './page-side'
import { usePageSide } from './use-page-side'

/** What went wrong, above what a side of the page shows: what is of the whole window is said on the side in use alone. */
export const SideFailures: FC<PageSideProps> = ({ side }) => {
  const { state, ways } = useFrameModel()
  const { records, tasks } = state
  const { projects } = records
  const { moving, pinning, copying, savePage, inApp, opening, importing, newScratch } = tasks
  const { isUsed, shown } = usePageSide(side)
  return (
    <>
      {isUsed && <Failure error={projects.error} onRetry={() => void projects.refetch()} />}
      {isUsed && <Failure error={moving.error} />}
      {isUsed && <Failure error={pinning.error} />}
      {isUsed && <Failure error={copying.error} />}
      {savePage.variables?.id === shown.place?.id && <Failure error={savePage.error} />}
      {inApp.variables?.id === (shown.linked.fileId ?? shown.itemId) && <Failure error={inApp.error} />}
      {isUsed && <Failure error={opening.error} />}
      {isUsed && (
        <Failure error={importing.error} onRetry={() => ways.importPage(importing.variables?.folderId ?? null)} />
      )}
      {isUsed && <Failure error={newScratch.error} onRetry={ways.createScratch} />}
    </>
  )
}
