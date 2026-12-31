import type { ReviewSpot } from '@ipc/types/review-spot'

/** Where to look in a pull request: at a file, and with a comment on some lines of it that is still to be written. */
export interface PullSpot {
  readonly path: string
  readonly comment?: ReviewSpot
}

/** Opens a pull request, where the person left it or at a spot. */
export type OpenPull = (codebaseId: string, number: number, at?: PullSpot) => void
