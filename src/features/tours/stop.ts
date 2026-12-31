import type { Found, ShownLine } from '@components/code'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'
import type { DiffSide } from '@ipc/types/diff-side'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'

/** What a pull request did to the file of a stop. */
export interface ChangeOfStop {
  /** Every line of it before and after. */
  readonly lines: readonly ShownLine[]
  /** The state that the lines of the stop are in, and the commit that has it by now. */
  readonly side: DiffSide
  readonly commit: string
  /** The file as the pull request has it, or nothing for one that it does not change. */
  readonly file?: FileOfPullRequest
}

export interface StopThere {
  readonly state: 'there'
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly text: string
  /** Where its lines are by now. Nothing for a whole file. */
  readonly found?: Found
  /** Only in a tour of a pull request. */
  readonly change?: ChangeOfStop
}

/** What is there of a stop by now. It is `off` when Strander may not read the pull request of the tour. */
export type FoundStop =
  | { readonly state: 'reading' | 'gone' | 'unlinked' | 'off' }
  | { readonly state: 'failed'; readonly error: CommandError }
  | StopThere

/** The way within a codebase, of a file that is named with the folder of that first. */
export const pathOf = (file: string) => file.slice(file.indexOf('/') + 1)

export const folderOf = (file: string) => file.slice(0, file.indexOf('/'))
