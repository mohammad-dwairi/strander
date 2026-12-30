import type { ElementContent, Root, RootContent } from 'hast'

import { elementOf, paragraphsOf, withBlocks } from './element'
import { drawnAs, endsBefore, isVoid } from './tags'
import { type Token, tokensIn } from './tokens'

interface Open {
  readonly name: string
  readonly given: ReadonlyMap<string, string>
  readonly children: ElementContent[]
}

/** Puts together what stands beside each other: the tags that are written there, and the elements between them. */
const builder = () => {
  const top: ElementContent[] = []
  const open: Open[] = []
  const add = (node: ElementContent) => (open.at(-1)?.children ?? top).push(node)
  const end = () => {
    const { name, given, children } = open.pop()!
    const isAlone = name === 'summary' && open.at(-1)?.name !== 'details'
    add(withBlocks(elementOf(isAlone ? 'div' : drawnAs(name)!, given, children)))
  }
  const take = (token: Token) => {
    if (token.is === 'text') {
      add({ type: 'text', value: token.value })
      return
    }
    const { name, source } = token
    const as = drawnAs(name)
    if (as === undefined) {
      add({ type: 'text', value: source })
      return
    }
    if (token.is === 'close') {
      const from = open.findLastIndex((one) => one.name === name)
      while (from >= 0 && open.length > from) {
        end()
      }
    } else if (as !== '') {
      while (open.length > 0 && endsBefore(name, open.at(-1)!.name)) {
        end()
      }
      open.push({ name, given: token.given, children: [] })
      if (isVoid(name)) {
        end()
      }
    }
  }
  const all = () => {
    while (open.length > 0) {
      end()
    }
    return top
  }
  return { add, take, all }
}

/** What stands in one element, with the tags in it as elements of ours. */
const drawn = (children: readonly RootContent[]): ElementContent[] => {
  const built = builder()
  for (const node of children) {
    if (node.type === 'raw') {
      tokensIn(node.value).forEach(built.take)
    } else if (node.type === 'element') {
      built.add(withBlocks({ ...node, children: drawn(node.children) }))
    } else if (node.type === 'text') {
      built.add(node)
    }
  }
  return built.all()
}

/**
 * Makes elements of ours of the HTML in a text of GitHub. The
 * HTML is read here, tag by tag, and never by the page: what comes out holds nothing but the elements and the few
 * attributes that `tags.ts` and `element.ts` have, and every other tag stays the text that it is.
 */
export const drawGitHub = (tree: Root) => {
  tree.children = paragraphsOf(drawn(tree.children))
}
