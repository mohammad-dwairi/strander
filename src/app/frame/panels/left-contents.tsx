import type { FC } from 'react'

import { Contents } from '@app/contents'
import { useFrameModel } from '../model'

/** The items and folders of what is open. */
export const LeftContents: FC = () => {
  const { state, onScreen, ways } = useFrameModel()
  const { workspace, records, rows, tasks, asks, panels } = state
  const { here, project, items, folders, own } = records
  const { moving, pinning } = tasks
  return (
    <Contents
      workspace={workspace}
      projectName={project?.details.name}
      key={here.projectId}
      items={items.data}
      folders={folders.data}
      openId={onScreen.openId}
      openRows={rows.open}
      onOpenRows={rows.setOpen}
      onReveal={rows.reveal}
      error={folders.error ?? (project ? null : own.error)}
      onRetry={() => {
        void folders.refetch()
        if (own.error) {
          void own.refetch()
        }
      }}
      blocked={onScreen.blocked}
      onHome={ways.goHome}
      onOpen={ways.openHere}
      onCreate={ways.create}
      onTask={asks.setTask}
      onItem={ways.doWithItem}
      onMove={moving.move}
      onSort={moving.sort}
      pinsOf={pinning.menuOf}
      onHide={() => panels.showLeft()}
      isNewOpen={asks.isNewOpen}
      onNewOpen={asks.setNewOpen}
      onPinNote={() => asks.setDialog('new-pinned-note')}
      onTrack={onScreen.trackers.newTracker}
      onLinkCode={() => asks.setDialog('link-codebase')}
      onLinkFolder={onScreen.folders.link}
      onRemind={() => asks.setDialog('new-reminder')}
    />
  )
}
