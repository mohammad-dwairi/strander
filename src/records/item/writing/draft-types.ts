import type { Canvas } from '@ipc/types/canvas'
import type { Look } from '@ipc/types/look'
import type { Screens } from '@ipc/types/screens'
import type { Tour } from '@ipc/types/tour'

export interface DocumentDraft {
  readonly kind: 'document'
  readonly text: string
  readonly screens: Screens
  readonly look?: Look
}

export interface CanvasDraft extends Canvas {
  readonly kind: 'canvas'
}

/** A page of HTML, which is written as what it is made of. */
export interface PageDraft {
  readonly kind: 'page'
  readonly html: string
}

/** A tour of code. An app writes one, and the person says of a step that it is still right. */
export interface TourDraft extends Tour {
  readonly kind: 'tour'
}

export interface ScratchDraft {
  readonly kind: 'scratch'
  readonly text: string
  readonly look?: Look
}

export interface Draft {
  readonly title: string
  readonly content: DocumentDraft | CanvasDraft | PageDraft | TourDraft | ScratchDraft
}
