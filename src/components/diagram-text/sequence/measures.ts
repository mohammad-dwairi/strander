import { widthOf } from '../text-size'

/** The widest line of a message or a note. */
export const MOST_WIDTH = 260

/** The room around the words of a note. */
export const PAD = 12

/** Half the width of the bar on the line of somebody who is busy. */
export const HALF_BAR = 5

/** How far a message to oneself goes out, and down. */
export const LOOP = { x: 34, y: 22 } as const

/** The height of the name of a frame. */
export const TAB = 22

/** The width of the widest of some lines. */
export const widest = (lines: readonly string[]) => Math.max(0, ...lines.map(widthOf))
