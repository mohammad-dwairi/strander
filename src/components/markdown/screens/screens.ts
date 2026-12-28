import type { Element, Root, RootContent } from 'hast'

import type { Screens } from '@ipc/types/screens'

/** How a text says that a new screen starts there when it is presented. Other programs that read Markdown skip it. */
export const SCREEN_BREAK = '<!-- pagebreak -->'

export const isScreenBreak = (html: string) => /^<!--\s*pagebreak\s*-->$/i.test(html.trim())

/** What is on screen at one time. */
export interface Screen {
  /** The name of the document, which stands above what it starts with. */
  readonly title?: string
  readonly tree: Root
}

const isElement = (node?: RootContent): node is Element => node?.type === 'element'

/** The level of a heading, or nothing for anything else. */
const depthOf = (node?: RootContent) => {
  const level = isElement(node) && /^h([1-6])$/.exec(node.tagName)?.[1]
  return level ? Number(level) : undefined
}

const wordsOf = (node: RootContent | Element['children'][number]): string => {
  if (node.type === 'text') {
    return node.value
  }
  return 'children' in node ? node.children.map(wordsOf).join('') : ''
}

/** Whether it is a note in the text for who writes it, which nobody who is shown the text should read. */
const isComment = (html: string) => html.startsWith('<!--') && html.indexOf('-->') === html.length - 3

const isFootnotes = (node: RootContent) => isElement(node) && node.properties.dataFootnotes !== undefined

/**
 * Parts a text into what is on screen at one time, in order. The first screen has the name of the document, by itself
 * when the text goes on with a heading. The text can say the name itself, and then it is there once.
 */
export const screensOf = ({ children }: Root, title: string, screens: Screens): readonly Screen[] => {
  const deepest = { headings: 2, 'all-headings': 6, breaks: 0 }[screens]
  const parts: RootContent[][] = [[]]
  for (const node of children) {
    if (node.type === 'raw') {
      const html = node.value.trim()
      if (isScreenBreak(html)) {
        parts.push([])
      }
      if (isComment(html)) {
        continue
      }
    }
    if (node.type === 'text' && !node.value.trim()) {
      continue
    }
    const isStart = (depthOf(node) ?? Infinity) <= deepest || isFootnotes(node)
    if (isStart) {
      parts.push([])
    }
    parts.at(-1)!.push(node)
  }
  const [intro, ...rest] = parts
  const written = rest.filter((part) => part.length > 0)
  const first = intro[0] ?? written[0]?.[0]
  const isNamed = depthOf(first) !== undefined && wordsOf(first).trim() === title.trim()
  // Each has nodes of its own, because the renderer changes the ones it is given.
  const tree = (children: RootContent[]): Root => ({
    type: 'root',
    children: structuredClone(children)
  })
  return [...(isNamed && intro.length === 0 ? [] : [intro]), ...written].map((part, place) => ({
    title: place === 0 && !isNamed ? title : undefined,
    tree: tree(part)
  }))
}
