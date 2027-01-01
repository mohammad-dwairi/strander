import { diff } from '@codemirror/merge'
import type { Element } from 'hast'

import { wordsOf } from '../words-of'
import { keyOf } from './parts'

/** Something of two texts beside each other: in both as it is, in both and changed, or in one of them alone. */
export type Pair =
  | { readonly is: 'same'; readonly after: Element }
  | { readonly is: 'changed'; readonly before: Element; readonly after: Element }
  | { readonly is: 'removed'; readonly before: Element }
  | { readonly is: 'added'; readonly after: Element }

/** How much two parts need to have in common to be one that was changed, and not another one in its place. */
const ALIKE = 0.35

/** The most pairs that are weighed against each other. */
const MOST = 20_000

const bagOf = (part: Element) => {
  const bag = new Map<string, number>()
  const words =
    wordsOf(part)
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  words.forEach((word) => bag.set(word, (bag.get(word) ?? 0) + 1))
  return { bag, count: words.length }
}

/** How much of the words of two parts is in both, from 0 to 1. */
const likeness = (one: ReturnType<typeof bagOf>, other: ReturnType<typeof bagOf>) => {
  let common = 0
  for (const [word, count] of one.bag) {
    common += Math.min(count, other.bag.get(word) ?? 0)
  }
  return common === 0 ? 0 : (2 * common) / (one.count + other.count)
}

/** What stands in the place of something else: which of it is the same part with other words, in the order of both. */
const pairChanged = (before: readonly Element[], after: readonly Element[]): Pair[] => {
  const removed = (parts: readonly Element[]) => parts.map((before): Pair => ({ is: 'removed', before }))
  const added = (parts: readonly Element[]) => parts.map((after): Pair => ({ is: 'added', after }))
  if (before.length * after.length > MOST) {
    return [...removed(before), ...added(after)]
  }
  const [befores, afters] = [before.map(bagOf), after.map(bagOf)]
  const like = before.map((part, one) =>
    after.map((next, other) => {
      const much = part.tagName === next.tagName ? likeness(befores[one], afters[other]) : 0
      return much < ALIKE ? 0 : much
    })
  )
  const best = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0))
  for (let one = before.length - 1; one >= 0; one -= 1) {
    for (let other = after.length - 1; other >= 0; other -= 1) {
      const paired = like[one][other] && like[one][other] + best[one + 1][other + 1]
      best[one][other] = Math.max(paired, best[one + 1][other], best[one][other + 1])
    }
  }
  const pairs: Pair[] = []
  let [one, other, fromOne, fromOther] = [0, 0, 0, 0]
  const flush = () => {
    pairs.push(...removed(before.slice(fromOne, one)), ...added(after.slice(fromOther, other)))
  }
  while (one < before.length && other < after.length) {
    const much = like[one][other]
    if (much && best[one][other] === much + best[one + 1][other + 1]) {
      flush()
      pairs.push({ is: 'changed', before: before[one++], after: after[other++] })
      ;[fromOne, fromOther] = [one, other]
    } else if (best[one][other] === best[one + 1][other]) {
      one += 1
    } else {
      other += 1
    }
  }
  ;[one, other] = [before.length, after.length]
  flush()
  return pairs
}

/** Sets the parts of two texts beside each other, as many that are the same as there can be. */
export const pairsOf = (before: readonly Element[], after: readonly Element[]): Pair[] => {
  // Each part is one sign, the same one for the same part, so that whole parts are compared as letters are.
  const signs = new Map<string, string>()
  const written = (parts: readonly Element[]) =>
    parts
      .map((part) => {
        const key = keyOf(part)
        const sign = signs.get(key) ?? String.fromCharCode(signs.size + 1)
        signs.set(key, sign)
        return sign
      })
      .join('')
  const pairs: Pair[] = []
  let at = 0
  for (const { fromA, toA, fromB, toB } of diff(written(before), written(after))) {
    pairs.push(...after.slice(at, fromB).map((after): Pair => ({ is: 'same', after })))
    pairs.push(...pairChanged(before.slice(fromA, toA), after.slice(fromB, toB)))
    at = toB
  }
  return [...pairs, ...after.slice(at).map((after): Pair => ({ is: 'same', after }))]
}
