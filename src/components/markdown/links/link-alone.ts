import { isLive, type LivePart } from '@components/links'
import type { Props } from '../elements'
import { wordsOf } from './words-of'

/** The link that a paragraph is, when nothing else is in it. */
export const linkAlone = (node: Props<'p'>['node']): LivePart | undefined => {
  const [link, ...others] = node?.children ?? []
  if (link?.type !== 'element' || link.tagName !== 'a' || others.length > 0) {
    return undefined
  }
  const { href } = link.properties
  return typeof href === 'string' && isLive(href) ? { href, words: wordsOf(link).trim() } : undefined
}
