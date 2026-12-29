import type { Blockquote, List, ListItem, Paragraph, PhrasingContent, Root, RootContent } from 'mdast'

import { lookIn } from '../table'
import type { Answer, Fold, Note, NoteKind, Part, Step } from './part'
import { isWebLink, webFormIn } from './web-link'

export const ANSWER = '<!-- answer -->'

export const WALKTHROUGH = '<!-- walkthrough -->'

/** What an answer without one says. */
export const UNANSWERED = 'Not answered yet'

const isAnswerSign = (html: string) => /^<!--\s*answer\s*-->$/i.test(html)

const isWalkthroughSign = (html: string) => /^<!--\s*walkthrough\s*-->$/i.test(html)

const NOTE = /^\[!(note|tip|important|warning|caution)\]([-+]?)(?:[ \t]+|(?=\n)|$)/i

const holdsLine = (node: PhrasingContent): boolean =>
  node.type === 'break' ||
  ('value' in node && node.value.includes('\n')) ||
  ('children' in node && node.children.some(holdsLine))

export const words = (value: string): PhrasingContent[] => (value ? [{ type: 'text', value }] : [])

/** What a quote says as a note, or nothing when it is only a quote. */
const noteIn = ({ children }: Blockquote, text: string): Note | undefined => {
  const [first, ...rest] = children
  if (first?.type !== 'paragraph') {
    return undefined
  }
  const [sign, ...others] = first.children
  if (sign?.type !== 'text') {
    return undefined
  }
  const [found, kind, fold] = NOTE.exec(sign.value) ?? []
  // Whoever wrote a backslash before it wants the words. The parser can tell no position of a part of a line.
  if (!found || !text.startsWith(found.trimEnd(), first.position?.start.offset)) {
    return undefined
  }
  const all = [...words(sign.value.slice(found.length)), ...others]
  const at = all.findIndex((node) => node.type === 'break' || (node.type === 'text' && node.value.includes('\n')))
  let title = all
  let lead: PhrasingContent[] = []
  if (at >= 0) {
    const end = all[at]
    const value = end.type === 'text' ? end.value : '\n'
    const line = value.indexOf('\n')
    title = [...all.slice(0, at), ...words(value.slice(0, line))]
    lead = [...words(value.slice(line + 1)), ...all.slice(at + 1)]
  }
  if (title.some(holdsLine)) {
    return undefined
  }
  const start: Paragraph[] = lead.length > 0 ? [{ type: 'paragraph', children: lead }] : []
  return {
    kind: kind.toLowerCase() as NoteKind,
    fold: fold as Fold,
    title,
    body: [...start, ...rest]
  }
}

/** The question of an answer is its first line, when all of that is bold. */
const answerOf = ({ children }: Blockquote): Answer => {
  const [first, ...rest] = children
  const line = first?.type === 'paragraph' ? first.children : []
  const [question, ...others] = line
  return question?.type === 'strong' && others.length === 0
    ? { question: question.children, body: rest }
    : { question: [], body: children }
}

/** The title of a step is the bold start of its first line, when that ends there or is a sentence. */
const stepOf = ({ children }: ListItem): Step => {
  const [first, ...rest] = children
  const none = { title: [], body: children }
  if (first?.type !== 'paragraph') {
    return none
  }
  const [title, next, ...others] = first.children
  if (title?.type !== 'strong') {
    return none
  }
  if (!next) {
    return { title: title.children, body: rest }
  }
  const isBreak = next.type === 'break'
  const [blank] = (next.type === 'text' && /^\s+/.exec(next.value)) || ['']
  const isSentence = /[.:!?]$/.test(plainWords(title)) && blank !== ''
  if (!isBreak && !blank.includes('\n') && !isSentence) {
    return none
  }
  const start = next.type === 'text' ? words(next.value.slice(blank.length)) : []
  const line: Paragraph = {
    type: 'paragraph',
    children: [...start, ...others]
  }
  return {
    title: title.children,
    body: line.children.length > 0 ? [line, ...rest] : rest
  }
}

/** The steps of a numbered list. One that begins elsewhere, or has tasks, stays a list. */
const stepsIn = ({ ordered, start, children }: List) => {
  const isPlain = children.every(({ checked }) => typeof checked !== 'boolean')
  return ordered && (start ?? 1) === 1 && isPlain ? children.map(stepOf) : undefined
}

/** A link of the web that is shown as something else by the comment above it. */
const webPart = (comment: RootContent, node?: RootContent): Part | undefined => {
  const as = comment.type === 'html' ? webFormIn(comment.value) : undefined
  return node && as && isWebLink(node) ? { node, comment, as } : undefined
}

/** The blocks in a step of a walkthrough, where of all that a comment can say only a link of the web is something else. */
export const webPartsOf = (body: readonly RootContent[]): readonly Part[] =>
  body.flatMap((node, at) => {
    if (at > 0 && webPart(body[at - 1], node)) {
      return []
    }
    return webPart(node, body[at + 1]) ?? { node }
  })

/** What a block is by the comment above it, or nothing when that says nothing of it. */
const signedPart = (comment: RootContent, node?: RootContent): Part | undefined => {
  if (comment.type !== 'html') {
    return undefined
  }
  const sign = comment.value.trim()
  if (node?.type === 'blockquote' && isAnswerSign(sign)) {
    return { node, comment, answer: answerOf(node) }
  }
  if (node?.type === 'table') {
    const look = lookIn(comment.value)
    return look && { node, comment, look }
  }
  if (node?.type === 'list' && isWalkthroughSign(sign)) {
    const steps = stepsIn(node)
    return steps && { node, comment, steps }
  }
  return webPart(comment, node)
}

/** The blocks at the top of a text. Only there is something a note or an answer. */
export const partsOf = ({ children }: Root, text: string): readonly Part[] => {
  const parts: Part[] = []
  for (let at = 0; at < children.length; at += 1) {
    const node = children[at]
    const signed = signedPart(node, children[at + 1])
    if (signed) {
      parts.push(signed)
      at += 1
    } else {
      parts.push({
        node,
        note: node.type === 'blockquote' ? noteIn(node, text) : undefined
      })
    }
  }
  return parts
}

/** The words of a cell or of anything else, without what marks them. */
export const plainWords = (node: { value?: string; children?: readonly object[] }): string =>
  node.value ?? node.children?.map(plainWords).join('') ?? ''
