import { useState } from 'react'

import { useFocusSide } from '@app/panels'
import { useKeptScroll, useOpenRows, usePlaces } from '@app/places'
import { useIsTabbing, useNow } from '@app/watching'
import { nothingCaptured } from '@features/home'
import type { FrameProps } from '../frame-props'
import { useAsks } from './use-asks'
import { useCodeAsks } from './use-code-asks'
import { useItemTasks } from './use-item-tasks'
import { useOpenCode } from './use-open-code'
import { useOpenRecords } from './use-open-records'
import { usePageFiles } from './use-page-files'
import { usePanels } from './use-panels'

export type FrameState = ReturnType<typeof useFrameState>

/** All that the window knows by itself: where the person is, the records there, the panels, and what is asked. */
export const useFrameState = (props: FrameProps) => {
  const { workspace, workspaces, kept, firstId, terminals } = props
  const now = useNow()
  const places = usePlaces(workspace.id, kept, firstId)
  const { projectId, sides, at } = places
  const scroll = useKeptScroll(
    sides.map((side) => ({
      projectId,
      // Home covers what is open in no project.
      itemId: projectId || places.itemId ? side?.itemId : undefined
    })),
    at
  )
  const focus = useFocusSide(scroll.contentRefs, at)
  const isTabbing = useIsTabbing()
  const asks = useAsks()
  const codeAsks = useCodeAsks()
  const pageFiles = usePageFiles()
  /** What is typed on Home and not kept yet. */
  const [captured, setCaptured] = useState(nothingCaptured)
  const records = useOpenRecords(workspace, workspaces, places)
  const { project } = records
  const code = useOpenCode(workspace.id, project?.id)
  const panels = usePanels({ hasProject: project !== undefined, hasGit: code.git.data != null, terminals })
  const tasks = useItemTasks(props, records)
  const rows = useOpenRows(project?.id ?? workspace.id)
  return {
    ...props,
    now,
    places,
    scroll,
    focus,
    isTabbing,
    asks,
    codeAsks,
    pageFiles,
    captured,
    setCaptured,
    records,
    code,
    panels,
    tasks,
    rows
  }
}
