import { isPart, type LivePart, type WebForm } from '@components/links'
import type { Props } from '../elements'
import { wordsOf } from '../words-of'

/** The link that a paragraph is, when nothing else is in it. */
export const linkAlone = (node: Props<'p'>['node']): LivePart | undefined => {
  const [link, ...others] = node?.children ?? []
  if (link?.type !== 'element' || link.tagName !== 'a' || others.length > 0) {
    return undefined
  }
  const { href } = link.properties
  if (typeof href !== 'string') {
    return undefined
  }
  const { dataWeb } = node!.properties
  const as = dataWeb as WebForm | undefined
  const part: LivePart = { href, words: wordsOf(link).trim(), ...(as && { as }) }
  return isPart(part) ? part : undefined
}
