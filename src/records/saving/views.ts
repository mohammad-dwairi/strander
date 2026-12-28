/** Counts the views that show each record, because both sides of the page can show the same one. */
export const countViews = () => {
  let counts = new Map<string, number>()
  return {
    has: (id: string) => counts.has(id),

    /** One more view, until the function that it returns is called. Without any view left, `onLast` is called then. */
    show: (id: string, onLast: () => void) => {
      counts.set(id, (counts.get(id) ?? 0) + 1)
      return () => {
        const left = (counts.get(id) ?? 0) - 1
        if (left > 0) {
          return void counts.set(id, left)
        }
        counts.delete(id)
        onLast()
      }
    },

    /** The person leaves all of them at once, such as with the window, so none holds its record any more. */
    leave: () => void (counts = new Map())
  }
}
