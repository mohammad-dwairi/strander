/** The first window. What is kept under a plain key is of it, and of the Mac. */
const FIRST = 'main'

/** The label of this window, which stands in the address of its page when there are several, and else is that of the first. */
export const windowLabel = () => new URLSearchParams(window.location.search).get('window') ?? FIRST

const prefix = () => (windowLabel() === FIRST ? '' : `${windowLabel()}/`)

/** What this window kept for itself on this Mac, such as what is open in it. */
export const readOfWindow = (key: string) => {
  try {
    return localStorage.getItem(prefix() + key) ?? undefined
  } catch {
    return undefined
  }
}

/** The same, or what the first one kept as long as this one has nothing of its own. */
export const readOfWindowOrFirst = (key: string) => {
  try {
    return readOfWindow(key) ?? localStorage.getItem(key) ?? undefined
  } catch {
    return undefined
  }
}

/** Keeps something for the next launch, which opens this window again. */
export const keepOfWindow = (key: string, value: string) => {
  try {
    localStorage.setItem(prefix() + key, value)
  } catch {
    // Storage that is refused or full changes only how the next launch begins.
  }
}

/** Forgets what a window kept that had the label of this one before. */
export const beginStorage = () => {
  const own = prefix()
  if (!own) {
    return
  }
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(own)) {
        localStorage.removeItem(key)
      }
    }
  } catch {
    // The window then begins with something of the other one, and works.
  }
}
