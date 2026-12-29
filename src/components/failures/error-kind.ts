/** A place in Strander's own code, as the built page names it. */
const PLACE = /\/assets\/([\w-]+\.js:\d+:\d+)/g

/**
 * What the log may have of an error: its kind, and where in Strander's code it was thrown. Never its message, which can
 * hold what a person wrote. Some engines begin the stack with the message, so that is taken out of it first.
 */
export const errorKind = (error: unknown) => {
  if (!(error instanceof Error)) {
    return typeof error
  }
  const stack = (error.stack ?? '').replace(error.message, '')
  const places = [...stack.matchAll(PLACE)].slice(0, 4).map(([, place]) => place)
  return places.length > 0 ? `${error.name} at ${places.join(', ')}` : error.name
}
