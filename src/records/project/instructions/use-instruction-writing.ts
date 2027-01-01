import { useEffect } from 'react'

import type { Project } from '@ipc/types/project'
import { useOpenWriting } from '@records/saving'
import type { InstructionWritings } from './instruction-writings'

/** Opens the instructions of a project to write in, for as long as the view is there. */
export const useInstructionWriting = (project: Project, writings: InstructionWritings) => {
  const { id } = project
  useEffect(() => writings.open(project), [project, writings])
  useEffect(() => {
    const leave = writings.show(id)
    return () => {
      leave()
      writings.end(id)
    }
  }, [id, writings])
  return useOpenWriting(writings, id)
}
