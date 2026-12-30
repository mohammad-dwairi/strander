import type { Element, ElementContent, Properties } from 'hast'

import { isBlock } from './tags'

const element = (tagName: string, properties: Properties, children: ElementContent[]): Element => ({
  type: 'element',
  tagName,
  properties,
  children
})

/** The few attributes that count, each with a value that was read here. No other one reaches an element. */
const propertiesOf = (tagName: string, given: ReadonlyMap<string, string>): Properties => {
  if (tagName === 'a') {
    return { href: given.get('href') }
  }
  if (tagName === 'img') {
    const width = /^(\d{1,4})(?:px)?$/.exec(given.get('width') ?? '')
    return { src: given.get('src'), alt: given.get('alt'), ...(width && { width: Number(width[1]) }) }
  }
  const start = tagName === 'ol' && /^\d{1,9}$/.exec(given.get('start') ?? '')
  return start ? { start: Number(start[0]) } : {}
}

const isElement = (node: ElementContent, tagName: string): node is Element =>
  node.type === 'element' && node.tagName === tagName

const isSpace = (node: ElementContent) => node.type === 'text' && node.value.trim() === ''

/** Puts the words that stand between blocks into paragraphs, as Markdown does with its own. */
export const paragraphsOf = (children: readonly ElementContent[]) => {
  const parts: ElementContent[] = []
  let line: Element | undefined
  for (const node of children) {
    if (node.type === 'element' && isBlock(node.tagName)) {
      line = undefined
      parts.push(node)
    } else if (line) {
      line.children.push(node)
    } else if (isSpace(node)) {
      parts.push(node)
    } else {
      line = element('p', {}, [node])
      parts.push(line)
    }
  }
  return parts
}

/** What folds, as a note of ours that opens and closes. */
const foldedOf = (isOpen: boolean, children: ElementContent[]) => {
  const summary = children.find((node) => isElement(node, 'summary'))
  const title: ElementContent[] = summary ? summary.children : [{ type: 'text', value: 'Details' }]
  return element('details', { dataNote: '', dataFold: isOpen ? '+' : '-' }, [
    element('summary', { dataTitle: '' }, title),
    element('div', {}, paragraphsOf(children.filter((node) => node !== summary)))
  ])
}

/** The rows of a table stand in a part of it, also when nobody wrote one. */
const partsOf = (children: ElementContent[]) => {
  const parts: ElementContent[] = []
  for (const node of children.filter((node) => !isSpace(node))) {
    const last = parts.at(-1)
    if (!isElement(node, 'tr')) {
      parts.push(node)
    } else if (last && isElement(last, 'tbody')) {
      last.children.push(node)
    } else {
      parts.push(element('tbody', {}, [node]))
    }
  }
  return parts
}

/** An element of ours for a tag that somebody wrote. */
export const elementOf = (tagName: string, given: ReadonlyMap<string, string>, children: ElementContent[]) => {
  if (tagName === 'details') {
    return foldedOf(given.has('open'), children)
  }
  return element(tagName, propertiesOf(tagName, given), tagName === 'table' ? partsOf(children) : children)
}

/** Lets a paragraph hold blocks, which one of a page cannot. */
export const withBlocks = (node: Element): Element =>
  node.tagName === 'p' && node.children.some((child) => child.type === 'element' && isBlock(child.tagName))
    ? { ...node, tagName: 'div', properties: { dataParagraph: '' } }
    : node
