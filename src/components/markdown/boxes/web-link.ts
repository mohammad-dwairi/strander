import type { RootContent } from 'mdast'

import { webAddress, type WebForm } from '@components/links'

/** The comment above a link of the web that is drawn as a card. Any other program shows the link alone. */
export const WEB_CARD = '<!-- link: card -->'

/** What such a comment says. */
export const webFormIn = (html: string): WebForm | undefined =>
  /^<!--\s*link:\s*card\s*-->$/i.test(html.trim()) ? 'card' : undefined

/** Whether a block is nothing but a link of the web. */
export const isWebLink = (node?: RootContent) => {
  if (node?.type !== 'paragraph') {
    return false
  }
  const [link, ...others] = node.children
  return link?.type === 'link' && others.length === 0 && webAddress(link.url) !== undefined
}
