/** On a phone the list of everything begins closed, so that it is not a screen after a screen of words. */
export const startIndex = () => {
  if (window.matchMedia('(max-width: 600px)').matches) {
    document.querySelectorAll<HTMLDetailsElement>('.groups details').forEach((group) => {
      group.open = false
    })
  }
}
