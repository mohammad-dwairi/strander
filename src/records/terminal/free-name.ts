import type { OpenTerminal } from './terminals-state'

/** A name that no other terminal has: the first one, or with a number after it. */
export const freeName = (first: string, list: readonly OpenTerminal[]) => {
  for (let number = 1; ; number++) {
    const name = number === 1 ? first : `${first} (${number})`
    if (!list.some((one) => one.name === name)) {
      return name
    }
  }
}
