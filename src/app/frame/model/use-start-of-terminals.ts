import { useEffect } from 'react'

import { codebaseName } from '@records/codebase'
import type { FrameState } from '../state/use-frame-state'

/** Lets a new terminal start in the codebase that is open. */
export const useStartOfTerminals = ({ workspace, records, code, terminals }: FrameState) => {
  const { codebase } = code
  const workspaceId = workspace.id
  const projectId = records.project?.id
  const codebaseId = codebase?.id
  const name = codebase && codebaseName(codebase)
  useEffect(() => {
    terminals.startIn(
      projectId && codebaseId && name ? { codebase: { workspaceId, projectId, id: codebaseId }, name } : undefined
    )
    return () => terminals.startIn()
  }, [terminals, workspaceId, projectId, codebaseId, name])
}
