import type { RootContent } from 'mdast'

import { webAddress, type WebForm } from '@components/links'

const names = { whole: 'preview', card: 'card' } as const

/** The comment above a link of the web that is drawn as something else. Any other program shows the link alone. */
export const webComment = (form: WebForm) => `<!-- link: ${names[form]} -->`

/** What such a comment says. */
export const webFormIn = (html: string): WebForm | undefined => {
  const [, name] = /^<!--\s*link:\s*(preview|card)\s*-->$/i.exec(html.trim()) ?? []
  if (!name) {
    return undefined
  }
  return name.toLowerCase() === 'card' ? 'card' : 'whole'
}

/** Whether a block is nothing but a link of the web. */
export const isWebLink = (node?: RootContent) => {
  if (node?.type !== 'paragraph') {
    return false
  }
  const [link, ...others] = node.children
  return link?.type === 'link' && others.length === 0 && webAddress(link.url) !== undefined
}
