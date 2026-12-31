import type { Element } from 'hast'

/** What a block of code says and in which language, or nothing for one without a language. */
export const codeIn = (node?: Element) => {
  const [code] = node?.children ?? []
  if (code?.type !== 'element' || code.tagName !== 'code') {
    return undefined
  }
  const { className } = code.properties
  const says = Array.isArray(className) ? className.find((one) => String(one).startsWith('language-')) : undefined
  if (!says) {
    return undefined
  }
  const text = code.children.map((child) => (child.type === 'text' ? child.value : '')).join('')
  return { language: String(says).slice('language-'.length), text, hasCuts: code.children.length > 1 }
}
