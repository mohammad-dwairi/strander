import { textsIn } from './sides'

/** The ids that the page kept under a key on this Mac, or nothing when no list is there. */
export const keptIds = (key: string): readonly string[] | undefined => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return Array.isArray(ids) ? textsIn(ids) : undefined
  } catch {
    return undefined
  }
}

/** Keeps ids for the next launch. */
export const keepIds = (key: string, ids: readonly string[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(ids))
  } catch {
    // Storage that is refused or full changes only what the next launch offers first, and has open.
  }
}
