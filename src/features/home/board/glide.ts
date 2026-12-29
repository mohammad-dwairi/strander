/** How long a part takes to its new place, in milliseconds. */
const TIME = 220

const isStill = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The parts on a board, but for the one that the pointer holds. */
const cellsOf = (board: HTMLElement) =>
  [...board.querySelectorAll<HTMLElement>(':scope > [data-part]')].filter(({ dataset }) => !dataset.held)

/** Where each part is, for `glideFrom` once the board is drawn anew. */
export const placesOn = (board: HTMLElement) =>
  new Map(cellsOf(board).map((cell) => [cell.dataset.part, cell.getBoundingClientRect()]))

/** Lets each part glide from where it was to where it stands now. */
export const glideFrom = (places: ReturnType<typeof placesOn>, board: HTMLElement) => {
  if (isStill()) {
    return
  }
  for (const cell of cellsOf(board)) {
    const from = places.get(cell.dataset.part)
    cell.getAnimations?.().forEach((animation) => animation.cancel())
    const to = cell.getBoundingClientRect()
    if (from && (from.left !== to.left || from.top !== to.top)) {
      cell.animate(
        [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }],
        { duration: TIME, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
      )
    }
  }
}
