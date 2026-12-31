/** How high the rows of every tree are, which their sheet says too. */
export const ROW_HEIGHT = 24

/** The row of a tree that something is in, with its id. Nothing for the space under the rows. */
export const rowOf = (target: EventTarget) => {
  const element = (target as Element).closest<HTMLElement>('[data-key]')
  return element ? { element, id: element.dataset.key! } : undefined
}

/** Where the menu of a row opens that a key asked for: below it. */
export const belowRow = (element: HTMLElement) => {
  const { left, bottom } = element.getBoundingClientRect()
  return { x: left + 24, y: bottom }
}
