import type { FC } from 'react'

import { Details } from '@features/items'
import { useFrameModel } from '../model'

/** What is at the right of the page: the ticket that is open beside its board, and the details, the questions, the versions, Activity or the AI apps. */
export const RightPanel: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, records, panels } = state
  const { sides, areDetailsShown, trackers, questions, versions, agents } = onScreen
  const { detailed, beside } = sides
  const item = detailed?.item
  const hide = () => panels.setDetailsShown(false)
  return (
    <>
      {beside}
      {areDetailsShown && detailed?.tracker.details?.(hide)}
      {areDetailsShown && item && item.kind !== 'scratch' && (
        <Details
          key={item.id}
          workspaceId={workspace.id}
          projectId={records.project?.id ?? null}
          item={item}
          items={records.itemList}
          onOpen={ways.openHere}
          onHide={hide}
        >
          {trackers.linkedTo(item.id)}
        </Details>
      )}
      {questions.panel}
      {versions.panel}
      {agents.panel}
      {agents.apps}
    </>
  )
}
