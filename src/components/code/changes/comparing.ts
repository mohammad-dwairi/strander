import { Chunk } from '@codemirror/merge'
import { Text } from '@codemirror/state'

import { type Change, exactly } from './rollback'

/** How exactly texts are compared: on a large one that differs a lot it gives up in time, and marks more than it has to. */
export const COMPARING = { scanLimit: 500, timeout: 100 }

/** A text as it is compared. The core gives every one with the same line end. */
export const textOf = (text: string) => Text.of(text.split('\n'))

/** The lines in which two texts differ. */
export const changesBetween = (before: Text, now: Text) => exactly(Chunk.build(before, now, COMPARING), before, now)

/** What was done to a line: it is new, it was another one, or something stood above it. */
export type LineChange = 'added' | 'modified' | 'removed'

/** What was done to a stretch of lines. */
export const changeOf = ({ fromA, toA, fromB, toB }: Change): LineChange =>
  fromA === toA ? 'added' : fromB === toB ? 'removed' : 'modified'
