import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { CodeFiles } from '@records/codebase'

/** Where a new file or a new folder goes. */
export interface NewCodePlace {
  /** The way of the folder that it goes into, which is empty for the codebase itself. */
  readonly folder: string
  readonly isFolder: boolean
}

/** A file or a folder of a codebase that the person does something to. */
export interface CodeTarget {
  readonly path: string
  readonly isFolder: boolean
}

/** The same with where it is, which is a codebase or a linked folder. */
export interface PlacedTarget extends CodeTarget {
  readonly codebase: CodebaseOfProject
}

export interface CodeTargetProps {
  readonly place: CodebaseOfProject
  readonly files: CodeFiles
  readonly onClose: () => void
}
