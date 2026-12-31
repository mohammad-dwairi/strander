/** A repository that takes long to be read is read less often, so that it is at rest most of the time. */
const REST = 10

/** How long the last reading of each codebase and worktree took, in milliseconds. */
const took = new Map<string, number>()

/** Reads something, and notes under its key how long that takes. */
export const timed = async <Read>(key: string, read: () => Promise<Read>) => {
  const start = performance.now()
  try {
    return await read()
  } finally {
    took.set(key, performance.now() - start)
  }
}

/** How long until it is read again: `least`, or more when it took long. In milliseconds. */
export const restAfter = (key: string, least: number) => Math.max(least, REST * (took.get(key) ?? 0))
