import type { FC } from 'react'

import { AllOf, type Listed } from '@app/contents'
import { useFrameModel } from '../model/frame-model'

export interface OpenListProps {
  readonly what: Listed
}

/** The page with all of a kind. */
export const OpenList: FC<OpenListProps> = ({ what }) => {
  const { state, ways } = useFrameModel()
  const { records, now } = state
  return (
    <AllOf
      key={`${records.project?.id} ${what}`}
      what={what}
      projects={records.projects.data}
      items={records.items.data}
      folders={records.folderList}
      now={now}
      onOpenProject={ways.goTo}
      onOpenItem={ways.openHere}
      onCreate={ways.create}
    />
  )
}
