import type { FC } from 'react'

import { NewItemMenu } from '@app/contents'
import { Button, IconButton } from '@components/controls'
import { ChangedLast } from '@features/items'
import { ProjectHome } from '@features/projects'
import type { Project } from '@ipc/types/project'
import { useRecentItems } from '@records/item'
import { useFrameModel } from '../../model'

export interface OpenProjectHomeProps {
  readonly project: Project
}

/** The home page of the open project. */
export const OpenProjectHome: FC<OpenProjectHomeProps> = ({ project }) => {
  const { state, onScreen, ways } = useFrameModel()
  const { records, now, asks, code, panels } = state
  const recent = useRecentItems(project.workspaceId, project.id)
  const items = records.items.data?.filter(({ kind }) => kind !== 'scratch')
  const { list, newTracker } = onScreen.trackers
  // It is new only once all of it is read and there is nothing.
  const holds = [items, records.folders.data, onScreen.trackers.all, onScreen.questions.all, code.codebases.data]
  const isNew = holds.every((some) => some?.length === 0)
  // Until then nothing is said of it, unless something could not be read.
  if (!holds.every(Boolean) && !recent.data && !recent.error) {
    return null
  }
  return (
    <ProjectHome
      project={project}
      now={now}
      onOpenPin={ways.openPin}
      onShowInstructions={() => asks.setDialog('project-settings')}
      beginnings={
        isNew
          ? {
              onCreate: ways.create,
              onNewTracker: newTracker,
              onLinkCodebase: () => asks.setDialog('link-codebase'),
              onShowApps: () => panels.showApps(true)
            }
          : undefined
      }
    >
      {onScreen.questions.list}
      {list}
      <ChangedLast
        items={recent.data?.filter(({ item }) => item.kind !== 'scratch')}
        count={items?.length ?? 0}
        error={records.items.error ?? recent.error}
        now={now}
        onOpen={ways.openHere}
        newItem={(at) => (
          <NewItemMenu
            trigger={at === 'sign' ? <IconButton icon="plus" label="New item" /> : <Button>New item</Button>}
            blocked={onScreen.blocked}
            isInProject
            onCreate={ways.create}
          />
        )}
        onShowAll={() => ways.showAll('item')}
        onRetry={() => void Promise.all([records.items.refetch(), recent.refetch()])}
      />
    </ProjectHome>
  )
}
