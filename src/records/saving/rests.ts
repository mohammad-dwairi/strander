/** Waits until the person rests, for each record by itself. `onRest` is called for one that nobody typed in for `time` milliseconds. */
export const createRests = (time: number, onRest: (id: string) => void) => {
  const rests = new Map<string, ReturnType<typeof setTimeout>>()
  const stop = (id: string) => {
    clearTimeout(rests.get(id))
    rests.delete(id)
  }
  return {
    has: (id: string) => rests.has(id),
    /** Begins to wait anew. */
    start: (id: string) => {
      stop(id)
      rests.set(
        id,
        setTimeout(() => onRest(id), time)
      )
    },
    stop
  }
}
