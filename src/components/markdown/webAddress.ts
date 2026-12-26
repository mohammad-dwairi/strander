/** The longest address that is shown, in UTF-16 code units. */
const LONGEST = 8192;

/**
 * The address a link leads to, spelled out in full, when it is one of the web. Nothing for every other scheme, and for
 * an address with a user name or a password, whose start can read like another site.
 */
export function webAddress(written = ""): string | undefined {
  try {
    const { protocol, username, password, href } = new URL(written);
    const isWeb = protocol === "http:" || protocol === "https:";
    return isWeb && !username && !password && href.length <= LONGEST
      ? href
      : undefined;
  } catch {
    return undefined;
  }
}
