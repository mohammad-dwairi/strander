/** The longest address that is shown, in UTF-16 code units. */
const LONGEST = 8192

/**
 * The address a link leads to, spelled out in full, when it is one of the web. Nothing for every other scheme, and for
 * an address with a user name or a password, whose start can read like another site.
 */
export const webAddress = (written = ''): string | undefined => {
  try {
    const { protocol, username, password, href } = new URL(written)
    const isWeb = protocol === 'http:' || protocol === 'https:'
    return isWeb && !username && !password && href.length <= LONGEST ? href : undefined
  } catch {
    return undefined
  }
}

/** The site of a web address, without what a reader does not need. */
const siteOf = (address: string) => new URL(address).host.replace(/^www\./, '')

/** Whether words say a web address in full. */
const says = (words: string, address: string) => {
  const plain = (text: string) => text.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  return plain(words) === plain(address)
}

/** What is told of a link of the web after its words: the site that it leads to, when they do not say it. */
export const noteOfWeb = (words: string, address: string) => (says(words, address) ? '' : ` (${siteOf(address)})`)

/** What is told of one that nobody can press: all of the address, unless the words are that. */
export const noteOfAddress = (words: string, address: string) =>
  words === address || `${words}/` === address ? '' : ` (${address})`

/** The words of a link of the web, or nothing when they are only its address. */
export const ownWords = (words: string, address: string) =>
  says(words, address) ? undefined : words.trim() || undefined

/** The address that a person typed, who rarely types its scheme, or nothing for other words. */
export const typedAddress = (typed: string): string | undefined => {
  const isWhole = /^https?:\/\//i.test(typed)
  // Another scheme is not one of the web, and a port follows a name with a dot.
  if (!isWhole && /^[a-z][a-z\d+-]*:/i.test(typed)) {
    return undefined
  }
  if (/\s/.test(typed) || !(isWhole || /[^.]\.[^.]/.test(typed))) {
    return undefined
  }
  const address = isWhole ? typed : `https://${typed}`
  return webAddress(address) && address
}
