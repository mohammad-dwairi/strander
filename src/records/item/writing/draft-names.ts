import type { ItemSummary } from '@ipc/types/item-summary'
import type { Draft } from './draft-types'

const defaultName = /^scratch\d+$/

/** Whether nobody has written anything in a scratch, nor given it a name. */
export const isUntouchedScratch = ({ title, content }: Draft) =>
  content.kind === 'scratch' && !content.text.trim() && (!title.trim() || defaultName.test(title.trim()))

/** The name of the next scratch, which the person can change: "scratch1", or the first after it that is free. */
export const nextScratchName = (items: readonly ItemSummary[]) => {
  const taken = new Set(items.map(({ title }) => title))
  let number = 1
  while (taken.has(`scratch${number}`)) {
    number++
  }
  return `scratch${number}`
}

/** The name of a copy: "Raft copy", or the first after it that is free. */
export const copyName = (title: string, items: readonly ItemSummary[]) => {
  const taken = new Set(items.map(({ title }) => title))
  for (let number = 1; ; number++) {
    const end = number === 1 ? ' copy' : ` copy ${number}`
    // A name has 120 characters at most.
    const name = [...title].slice(0, 120 - end.length).join('') + end
    if (!taken.has(name)) {
      return name
    }
  }
}
