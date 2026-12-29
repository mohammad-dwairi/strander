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
