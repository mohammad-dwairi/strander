import { call } from '@ipc/commands'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'

/** How the text of a file is read as the disk has it, to look at alone. */
export const codeText = (codebase: CodebaseOfProject, path: string) => ({
  queryKey: ['code-text', codebase.id, path],
  queryFn: async () => {
    const file = await call('read_code_file', { codebase, path, known: null })
    return { path, text: file!.text }
  },
  gcTime: 0
})
