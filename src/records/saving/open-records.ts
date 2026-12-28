import { createListeners } from '@components/listeners'

/** The records that are open in the window, by their ids. Each change makes another map, and another record in it. */
export const createOpenRecords = <Open extends object>() => {
  const { subscribe, tell } = createListeners()
  let all: ReadonlyMap<string, Open> = new Map()
  /** Puts one in the place of the one before, or takes it out when there is none. */
  const put = (id: string, record?: Open) => {
    const next = new Map(all)
    if (record) {
      next.set(id, record)
    } else {
      next.delete(id)
    }
    all = next
    tell()
  }
  return {
    subscribe,
    tell,
    all: () => all,
    get: (id: string) => all.get(id),
    put,
    /** Changes one that is open, and does nothing for any other. */
    update: (id: string, change: Partial<Open>) => {
      const record = all.get(id)
      if (record) {
        put(id, { ...record, ...change })
      }
    }
  }
}
