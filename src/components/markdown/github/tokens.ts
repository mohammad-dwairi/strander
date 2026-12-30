import { decodeNamedCharacterReference } from 'decode-named-character-reference'

/** A piece of HTML that somebody wrote: a tag with its attributes, or what stands between two. */
export type Token =
  | { readonly is: 'text'; readonly value: string }
  | { readonly is: 'open'; readonly name: string; readonly given: ReadonlyMap<string, string>; readonly source: string }
  | { readonly is: 'close'; readonly name: string; readonly source: string }

const value = `"[^"]*"|'[^']*'|[^\\s"'=<>\`]+`

/** A comment, also one that never ends, or a tag. */
const PIECE = new RegExp(
  `<!--[^]*?(?:-->|$)|<(/?)([a-z][a-z\\d-]*)((?:\\s+[^\\s"'<>/=]+(?:\\s*=\\s*(?:${value}))?)*)\\s*/?>`,
  'gi'
)

const ATTRIBUTE = new RegExp(`([^\\s"'<>/=]+)(?:\\s*=\\s*(${value}))?`, 'g')

const REFERENCE = /&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z\d]{1,31}));/gi

const signOf = (code: number) => (code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? code : 0xfffd)

/** The words of a text in which a sign can be written by its name or number. */
const plain = (text: string) =>
  text.replace(REFERENCE, (all: string, decimal?: string, hex?: string, name?: string) =>
    name
      ? decodeNamedCharacterReference(name) || all
      : String.fromCodePoint(signOf(decimal ? Number(decimal) : parseInt(hex!, 16)))
  )

const attributesIn = (text: string) => {
  const given = new Map<string, string>()
  for (const [, name, value = ''] of text.matchAll(ATTRIBUTE)) {
    const key = name.toLowerCase()
    // The first one counts, as in a browser.
    if (!given.has(key)) {
      given.set(key, plain(value.replace(/^(["'])([^]*)\1$/, '$2')))
    }
  }
  return given
}

/** The pieces of some HTML. It is only cut here: what a tag may do is for others to say. Comments are left out. */
export const tokensIn = (html: string): readonly Token[] => {
  const tokens: Token[] = []
  let at = 0
  const textTo = (end: number) => {
    if (end > at) {
      tokens.push({ is: 'text', value: plain(html.slice(at, end)) })
    }
  }
  for (const found of html.matchAll(PIECE)) {
    const [source, slash, tag, attributes] = found
    textTo(found.index)
    at = found.index + source.length
    if (tag) {
      const name = tag.toLowerCase()
      tokens.push(slash ? { is: 'close', name, source } : { is: 'open', name, given: attributesIn(attributes), source })
    }
  }
  textTo(html.length)
  return tokens
}
