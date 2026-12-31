import type { ElementContent, Root } from 'hast'

import { isOwn, type LivePart } from '@components/links'
import { topsOf } from '../tops'
import { wordsOf } from '../words-of'
import { linkAlone } from './link-alone'

/** A link of Strander in a text, with where it is written there. */
export interface PlacedLink extends LivePart {
  readonly from: number
  readonly to: number
}

/**
 * The links of a text that lead to something of Strander: those that stand alone and are drawn as that, and the others. The
 * address of one can be written elsewhere, and is among the `addresses`.
 */
export const ownLinksIn = (tree: Root) => {
  const alone: PlacedLink[] = []
  const others: PlacedLink[] = []
  const add = (all: PlacedLink[], node: ElementContent, link: LivePart) => {
    const [from, to] = [node.position?.start, node.position?.end]
    if (from?.offset !== undefined && to?.offset !== undefined) {
      all.push({ ...link, from: from.offset, to: to.offset })
    }
  }
  const visit = (node: ElementContent) => {
    if (node.type !== 'element') {
      return
    }
    const { href } = node.properties
    if (node.tagName === 'a' && typeof href === 'string' && isOwn(href)) {
      add(others, node, { href, words: wordsOf(node).trim() })
    } else {
      node.children.forEach(visit)
    }
  }
  for (const node of topsOf(tree)) {
    if (node.type !== 'element') {
      continue
    }
    const link = node.tagName === 'p' ? linkAlone(node) : undefined
    if (link && isOwn(link.href)) {
      add(alone, node, link)
    } else {
      visit(node)
    }
  }
  return { alone, others, addresses: tree.data?.ownAddresses ?? [] }
}
