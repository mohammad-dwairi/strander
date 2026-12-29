/** Where the strand beside the text goes down, and where a strand arrives, which is the edge of its card. */
const NEAREST = 42

const ARRIVAL = 76

/** How far it is from one strand to the next. */
const APART = 5.5

/** How far before its end a strand leaves the others. */
const BEND = 26

/** How far it takes the others to move up after one has left. */
const MOVING = 84

/** More strands than these at once are not told apart, so the last one stands for all that follow. */
export const MOST = 5

/** How far down the strand beside the text begins, next to the name of the document. Each other one begins a little lower. */
const TOP = 55

const LOWER = 2.7

const STEP = 6

const ease = (x: number) => {
  const at = Math.max(0, Math.min(1, x))
  return at * at * (3 - 2 * at)
}

/**
 * The way of a strand to each thing in a document, down its side. `ends` says how far down each thing is, from the top.
 *
 * The next one to leave is always beside the text, and the others move up once it has left, so none ever crosses another.
 * When there are more than `MOST`, the next one parts from the last each time that one leaves.
 */
export const strandsOf = (ends: readonly number[]): readonly string[] => {
  const leaves = ends.map((end) => Math.max(0, end - BEND))

  /** How far to the side a strand is at a height. */
  const at = (strand: number, y: number) => {
    const gone = leaves.slice(0, strand).reduce((sum, leave) => sum + ease((y - leave) / MOVING), 0)
    return NEAREST - Math.min(strand - gone, MOST - 1) * APART
  }

  return ends.map((end, strand) => {
    const last = leaves[strand]
    const points: string[] = []
    let y = Math.min(last, strand < MOST ? TOP + strand * LOWER : leaves[strand - MOST])
    for (; y < last; y += STEP) {
      points.push(`${at(strand, y).toFixed(2)} ${y.toFixed(1)}`)
    }
    const x = at(strand, last)
    points.push(`${x.toFixed(2)} ${last}`)
    // It goes on the way that it was going, and arrives level.
    const down = (end - last) * 0.6
    const on = x + (x - at(strand, last - 1)) * down
    const before = x + (ARRIVAL - x) * 0.34
    return `M${points.join('L')}C${on.toFixed(2)} ${last + down} ${before.toFixed(2)} ${end} ${ARRIVAL} ${end}`
  })
}
