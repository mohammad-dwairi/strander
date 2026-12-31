import type { FC } from 'react'

import { AllOf, type AllWhat } from '@app/contents'
import { useFrameModel } from '../../model'

export interface OpenListProps {
  readonly what: AllWhat
}

/** The page with all of them. */
export const OpenList: FC<OpenListProps> = ({ what }) => {
  const { state, onScreen, ways } = useFrameModel()
  const { records, now } = state
  return (
    <AllOf
      key={`${records.project?.id} ${what}`}
      what={what}
      projects={records.projects.data}
      items={records.items.data}
      folders={records.folderList}
      now={now}
      blocked={onScreen.blocked}
      isInProject={records.project !== undefined}
      onOpenProject={ways.goTo}
      onOpenItem={ways.openHere}
      onCreate={ways.create}
    />
  )
}
