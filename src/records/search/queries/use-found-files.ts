import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'

import { call } from '@ipc/commands'
import type { CommandError } from '@ipc/types/command-error'
import type { OneProject } from '@ipc/types/one-project'
import type { FileRoot } from '@records/codebase'
import { inCodeTurn } from './cache'

/** The files of several folders of the Mac whose names fit to a text, one folder after another. Nothing is looked for without one. */
export const useFoundFiles = ({ workspaceId, projectId }: OneProject, roots: readonly FileRoot[], sought: string) =>
  useQuery<readonly { readonly root: FileRoot; readonly path: string }[], CommandError>({
    queryKey: ['files-to-link', roots.map(({ id }) => id), sought],
    queryFn: sought
      ? ({ signal }) =>
          inCodeTurn(signal, async () => {
            const found = []
            const failures: unknown[] = []
            for (const root of roots) {
              signal.throwIfAborted()
              try {
                const { files } = await call('find_code_files', {
                  codebase: { workspaceId, projectId, id: root.id },
                  sought
                })
                found.push(...files.map(({ path }) => ({ root, path })))
              } catch (error) {
                failures.push(error)
              }
            }
            // One that is on a disk that is not there takes nothing from the others.
            if (failures.length > 0 && failures.length === roots.length) {
              throw failures[0]
            }
            return found
          })
      : skipToken,
    placeholderData: keepPreviousData,
    gcTime: 0
  })
