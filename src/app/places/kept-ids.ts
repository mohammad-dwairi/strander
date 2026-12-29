/** The ids that the page kept under a key on this Mac, or none when what is there is no list. */
export const keptIds = (key: string): readonly string[] => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []
  } catch {
    return []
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
