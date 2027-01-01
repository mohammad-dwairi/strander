import type { Element, ElementContent, RootContent } from 'hast'

/** A run of words with what stands among them, such as the text of a paragraph or what a step of a list begins with. */
export const WORDS = 'words'

const blocks = new Set(
  'p ul ol li dl dt dd table thead tbody tr td th blockquote aside section details summary figure pre hr h1 h2 h3 h4 h5 h6 div'.split(
    ' '
  )
)

/** What is drawn out of its words, or has none, so that no mark can stand among them. */
const whole = new Set(['pre', 'figure', 'hr', 'img', 'input'])

const isBlock = (node: RootContent) => node.type === 'element' && blocks.has(node.tagName)

export const isWhole = ({ tagName }: Element) => whole.has(tagName)

const isBlank = (node: RootContent) => node.type === 'text' && !node.value.trim()

/** The parts of a block, or of a text: the blocks in it, and each run of words between them as one more. */
export const partsIn = (children: readonly RootContent[]): Element[] => {
  const parts: Element[] = []
  let words: ElementContent[] = []
  const end = () => {
    if (!words.every(isBlank)) {
      parts.push({ type: 'element', tagName: WORDS, properties: {}, children: words })
    }
    words = []
  }
  for (const node of children) {
    if (isBlock(node)) {
      end()
      parts.push(node as Element)
    } else if (node.type !== 'doctype') {
      words.push(node)
    }
  }
  end()
  return parts
}

/** What parts are made of again. */
export const childrenOf = (parts: readonly Element[]): ElementContent[] =>
  parts.flatMap((part) => (part.tagName === WORDS ? part.children : [part]))

/** All that a part is, but where it stands in its text. */
export const keyOf = (part: Element) =>
  JSON.stringify(part, (name, value: unknown) => (name === 'position' || name === 'data' ? undefined : value))
