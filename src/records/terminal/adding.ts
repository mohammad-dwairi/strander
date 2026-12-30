/** The most letters that are kept of what a terminal said. */
const MOST = 4_000

/** What Claude Code and Codex say once they have a server, or when they had it before. */
const HAS_IT = /\bAdded\b.{0,40}\bMCP server\b|\bMCP server\b.{0,200}\balready exists\b/s

/** The signs with which a program colors what it says. */
// eslint-disable-next-line no-control-regex -- They begin with the sign for escape.
const COLORS = /\u001b\[[\d;?]*[A-Za-z]/g

/**
 * Reads along what a terminal says while it adds Strander to an app. The answer tells whether the app said that it has it.
 * A command that failed, or an app that says it in other words, only leaves the person without the tick.
 */
export const watchAdding = () => {
  const decoder = new TextDecoder()
  let said = ''
  return (bytes: Uint8Array) => {
    said = (said + decoder.decode(bytes, { stream: true })).slice(-MOST)
    return HAS_IT.test(said.replace(COLORS, ''))
  }
}
