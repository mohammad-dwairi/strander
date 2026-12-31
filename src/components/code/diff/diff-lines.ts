import type { LineRange } from '../place'

/** Which of the two states a line is in. */
export type DiffSide = 'before' | 'after'

/** Some lines of one side, counted from 1. */
export interface DiffLines extends LineRange {
  readonly side: DiffSide
}
