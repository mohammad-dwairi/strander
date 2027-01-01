import type { DocumentComment } from '@ipc/types/document-comment'
import type { OneDocument } from '@ipc/types/one-document'
import type { Version } from '@ipc/types/version'

/** The document that is commented on, as far as its comments show something of it. */
export interface About {
  readonly document: OneDocument
  readonly versions: readonly Version[]
  readonly comments: readonly DocumentComment[]
  /** What it says now, as far as that is known. */
  readonly text?: string
  /** Writes what it says from now on. */
  readonly onWrite: (text: string) => void
}
