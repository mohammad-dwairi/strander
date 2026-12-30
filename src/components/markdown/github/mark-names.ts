import type { Element, ElementContent, Parents, Root } from 'hast'

/** A person or a team, such as `@lina`, and a pull request or an issue, such as `#48`. An address of mail has neither. */
const NAME = /(?<![\w/@.#&-])(?:@[a-z\d](?:[a-z\d-]{0,38}(?:\/[\w-]{1,100})?)|#\d{1,9})(?![\w@/])/gi

/** Where such a sign is something else: in code, and in the words of a link. */
const isQuiet = (node: Parents) => node.type === 'element' && ['a', 'code', 'kbd', 'pre'].includes(node.tagName)

const marked = (value: string): ElementContent[] => {
  const parts: ElementContent[] = []
  let at = 0
  const textTo = (end: number) => end > at && parts.push({ type: 'text', value: value.slice(at, end) })
  for (const { 0: name, index } of value.matchAll(NAME)) {
    textTo(index)
    const mark: Element = {
      type: 'element',
      tagName: 'span',
      properties: { dataNamed: '' },
      children: [{ type: 'text', value: name }]
    }
    parts.push(mark)
    at = index + name.length
  }
  textTo(value.length)
  return parts
}

/** Marks the people and the pull requests that a text of GitHub names. They lead nowhere. */
export const markNames = (tree: Root) => {
  const open: Parents[] = [tree]
  for (let next = open.pop(); next; next = open.pop()) {
    if (!isQuiet(next)) {
      next.children = (next.children as ElementContent[]).flatMap((node) => {
        if (node.type === 'element') {
          open.push(node)
        }
        return node.type === 'text' ? marked(node.value) : [node]
      })
    }
  }
}
