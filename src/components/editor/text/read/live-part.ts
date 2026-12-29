import type { Paragraph, PhrasingContent } from 'mdast'

import { isLive } from '@components/links'
import { nodes } from '../../schema'

/** The words of a link without the signs of their marks. */
const wordsOf = (node: PhrasingContent): string =>
  'children' in node
    ? node.children.map(wordsOf).join('')
    : 'value' in node
      ? node.value
      : ('alt' in node && node.alt) || ' '

/** A paragraph that is nothing but a link to something of Strander. */
export const livePartOf = ({ children }: Paragraph) => {
  const [link, ...others] = children
  if (link?.type !== 'link' || others.length > 0 || !isLive(link.url)) {
    return undefined
  }
  const { url: href, title = null } = link
  const words = wordsOf(link).replace(/\s+/g, ' ').trim()
  return nodes.live.create({ href, words, title })
}
