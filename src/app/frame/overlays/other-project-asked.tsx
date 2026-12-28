import type { FC } from 'react'

import { OtherProject } from '@features/projects'
import { useFrameModel } from '../model/frame-model'

/** Asks before a link or a pin leads to another project. */
export const OtherProjectAsked: FC = () => {
  const { state, ways } = useFrameModel()
  const { records, asks, tasks } = state
  const { asked, setAsked } = asks
  const other = asked && records.list.find(({ id }) => id === asked.projectId)
  if (!other) {
    return null
  }
  return (
    <OtherProject
      project={other}
      onOpen={() => ways.goElsewhere(asked)}
      onOpenWindow={() => {
        setAsked(undefined)
        tasks.openWindow({ projectId: other.id, tabId: asked.id ?? null })
      }}
      onClose={() => setAsked(undefined)}
    />
  )
}
