export interface Listeners {
  /** Calls a function at each change, until the one that it returns is called. */
  readonly subscribe: (listener: () => void) => () => void
  readonly tell: () => void
}

/** Whoever wants to hear of a change of something that is kept outside of React. */
export const createListeners = (): Listeners => {
  const all = new Set<() => void>()
  return {
    subscribe: (listener) => {
      all.add(listener)
      return () => void all.delete(listener)
    },
    tell: () => all.forEach((listener) => listener())
  }
}
