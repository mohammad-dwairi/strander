import type { ChosenLines, CodeEditor, CodeText } from '@components/code'
import type { CodeFile } from '@ipc/types/code-file'
import type { CodeFileChange } from '@ipc/types/code-file-change'
import type { CodeFileRead } from '@ipc/types/code-file-read'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CommandError } from '@ipc/types/command-error'

/** A file that is open. Each change makes another one. */
export interface OpenFile {
  readonly codebase: CodebaseOfProject
  readonly path: string
  /** Nothing until the file is read. */
  readonly editor?: CodeEditor
  /** What the file has, as far as Strander knows, and the stamp of it. */
  readonly saved?: CodeText
  readonly stamp?: string
  readonly canWrite: boolean
  readonly isUnsaved: boolean
  /** It is on its way to another place, so nobody writes it until it is there. */
  readonly isMoving?: boolean
  readonly isSaving: boolean
  /** Whether anything was typed since it was opened. */
  readonly isChanged: boolean
  /** Why it could not be read or saved. Nothing is saved after it until the person types on, tries again or chooses. */
  readonly error?: CommandError
  /** Its tab is closed, so it ends once it is saved. */
  readonly isEnding: boolean
  /** The lines that are selected, or nothing for a cursor alone. */
  readonly lines?: ChosenLines
  /** Whether it is shown who wrote its lines. */
  readonly hasBlame?: boolean
}

export interface CodeCore {
  /** The file, or nothing when it still is as it is known. */
  readonly read: (file: CodeFileRead) => Promise<CodeFile | null>
  /** Writes a file and gives its new stamp. */
  readonly save: (change: CodeFileChange) => Promise<string>
}
