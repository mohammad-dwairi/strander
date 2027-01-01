import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import { createInstructionWritings } from '../instructions'
import { write } from './cache'

const gone: CommandError = { kind: 'user', code: 'project.not-found', message: 'the project is gone' }

/** What is being written for AI, which its views come and go without. */
export const useCreateInstructionWritings = () => {
  const cache = useQueryClient()
  const [writings] = useState(() =>
    createInstructionWritings({
      read: async (workspaceId, id) => {
        const project = (await call('list_projects', { workspaceId })).find((project) => project.id === id)
        if (!project) {
          throw gone
        }
        return project
      },
      save: async (change) => {
        const changed = await call('change_project', change)
        await write(cache, change.workspaceId, (projects) =>
          projects.map((project) => (project.id === changed.id ? changed : project))
        )
        return changed
      }
    })
  )
  return writings
}
