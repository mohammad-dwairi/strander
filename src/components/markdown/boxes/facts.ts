import type { PhrasingContent } from 'mdast'

/** The first sentence, when it is so short that it is the answer by itself, such as "Yes." or "Not in this release." */
const VERDICT = /^(?:[^\s.!?。]|\s(?=\S)|[.?](?=\S)){1,32}[.!。](?:\s+|$)/u

/** How many letters at the start of an answer are drawn large. Words that are bold count only as a whole. */
export const verdictIn = (text: string, isBold: boolean) => {
  const length = VERDICT.exec(text)?.[0].length ?? 0
  return isBold && length < text.length ? 0 : length
}

const FACT = /^([^\s:][^:\n]{0,29}):(?=\s|$)/

const CONFIDENCE = /^confidence:\s*(low|medium|high)\s*$/i

/** How long the name of a fact is with its colon, such as in "Decided: 11 December". Any other line is none. */
export const factIn = (text: string) => {
  const [name] = FACT.exec(text) ?? []
  if (!name) {
    return undefined
  }
  const confidence = CONFIDENCE.exec(text)?.[1].toLowerCase()
  return { name: name.length, confidence }
}

/** Which column of a comparison is chosen: the one whose name is bold. */
export const isBoldAlone = (cell?: { children: readonly PhrasingContent[] }) =>
  cell?.children.length === 1 && cell.children[0].type === 'strong'
