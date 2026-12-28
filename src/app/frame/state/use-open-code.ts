import { type CodePlace, codeTabAt, useCodebases, useOpenCodebase } from '@records/codebase'
import { coloursOf, namesColour, useGitState } from '@records/git'

export type OpenCode = ReturnType<typeof useOpenCode>

/** The codebases of the project on screen, the one that is open, and what Git says of that. */
export const useOpenCode = (workspaceId: string, projectId?: string) => {
  const codebases = useCodebases(workspaceId, projectId)
  const { codebase, open } = useOpenCodebase(codebases.data, projectId)
  const place = projectId && codebase ? { workspaceId, projectId, id: codebase.id } : undefined
  // The panels of the code and the page of a file ask for it again and again, and nothing else has to.
  const git = useGitState(place, false)
  const codebaseOf = (id: string) => codebases.data?.find((one) => one.id === codeTabAt(id)?.codebaseId)
  const colours = coloursOf(git.data?.changes)
  const ignored = new Set(git.data?.ignored)
  return {
    codebases,
    codebase,
    /** Opens one of them. */
    open,
    place,
    git,
    colours,
    ignored,
    /** The codebase of the file whose tab has that id. */
    codebaseOf,
    /** The file with code whose tab has that id. */
    fileAt: (id?: string) => (id && codebaseOf(id) ? codeTabAt(id) : undefined),
    /** Whether the last commit has a file, as far as is known of the codebase that is open. */
    isInHead: ({ codebaseId, path }: CodePlace) =>
      codebaseId === codebase?.id &&
      git.data?.head != null &&
      !['added', 'ignored'].includes(namesColour(colours, ignored, path) ?? ''),

    /** Opens the codebase of a file that comes on screen in the side in use, so that nobody commits in another one. */
    follow: (id?: string) => {
      const code = codeTabAt(id)
      if (code) {
        open(code.codebaseId)
      }
    }
  }
}
