import type { Commit } from '@ipc/types/commit'

/** How many colors the lines take in turn: see `--graph-*`. */
const COLOURS = 6

/** The most lines beside each other that are drawn. What is further out is not there to be followed anyway. */
export const MOST_LANES = 12

/** A line in one row, from its lane at the top to its lane at the bottom. */
export interface GraphLine {
  /** Nothing for one that begins at the commit of the row, or ends there. */
  readonly from?: number
  readonly to?: number
  readonly colour: number
}

/** What the graph has in the row of a commit. */
export interface GraphRow {
  readonly lane: number
  readonly colour: number
  readonly lines: readonly GraphLine[]
  /** How many lanes the row takes. */
  readonly width: number
}

/** A line that goes on, and the commit that it leads to. */
interface Lane {
  readonly to: string
  readonly colour: number
}

/**
 * The commits with none above one that was made on it. Git gives them by their time, which is the same for several that a program
 * makes at once, and wrong where a clock was. All else stays in its order.
 */
export const inOrder = (commits: readonly Commit[]): Commit[] => {
  const madeOn = new Map<string, Commit[]>()
  for (const commit of commits) {
    for (const parent of commit.parents) {
      const others = madeOn.get(parent)
      if (others) {
        others.push(commit)
      } else {
        madeOn.set(parent, [commit])
      }
    }
  }
  const ordered = new Set<Commit>()
  for (const commit of commits) {
    // No recursion, because a line of commits can be long.
    const waiting = [commit]
    for (let next = waiting.at(-1); next; next = waiting.at(-1)) {
      const before = madeOn.get(next.id)?.find((one) => !ordered.has(one))
      if (before) {
        waiting.push(before)
      } else {
        ordered.add(waiting.pop()!)
      }
    }
  }
  return [...ordered]
}

/**
 * Gives every commit its place in the graph. The commits are all that lead to each other, the newest first. A line stays in its
 * lane until the commit that it leads to, so that it can be followed.
 */
export const graphOf = (commits: readonly Commit[]): GraphRow[] => {
  const lanes: (Lane | undefined)[] = []
  const passed = new Set<string>()
  const freeLane = () => {
    const free = lanes.indexOf(undefined)
    return free < 0 ? lanes.length : free
  }
  /** A color that no other line has now, when there is one. */
  const freeColour = () => {
    const taken = new Set(lanes.map((lane) => lane?.colour))
    for (let colour = 0; colour < COLOURS; colour++) {
      if (!taken.has(colour)) {
        return colour
      }
    }
    return lanes.length % COLOURS
  }
  return commits.map(({ id, parents }) => {
    const lines: GraphLine[] = []
    let width = lanes.length
    const add = (line: GraphLine) => {
      if (Math.max(line.from ?? 0, line.to ?? 0) < MOST_LANES) {
        lines.push(line)
      }
    }
    const first = lanes.findIndex((lane) => lane?.to === id)
    const lane = first < 0 ? freeLane() : first
    const colour = lanes[first]?.colour ?? freeColour()
    lanes.forEach((other, at) => {
      if (!other) {
        return
      }
      if (other.to !== id) {
        return add({ from: at, to: at, colour: other.colour })
      }
      add({ from: at, colour: other.colour })
      lanes[at] = undefined
    })
    passed.add(id)
    // No line leads up.
    const below = parents.filter((parent) => !passed.has(parent))
    below.forEach((parent, order) => {
      const isMain = order === 0
      const there = isMain ? -1 : lanes.findIndex((other) => other?.to === parent)
      const to = isMain ? lane : there < 0 ? freeLane() : there
      lanes[to] ??= { to: parent, colour: isMain ? colour : freeColour() }
      add({ to, colour: lanes[to].colour })
    })
    while (lanes.length > 0 && !lanes.at(-1)) {
      lanes.pop()
    }
    width = Math.max(width, lanes.length, lane + 1)
    return { lane, colour, lines, width: Math.min(width, MOST_LANES) }
  })
}
