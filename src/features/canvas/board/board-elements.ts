/** The node or the line that something on the board belongs to. */
export const partOf = (target: EventTarget) => (target as Element).closest<HTMLElement | SVGElement>('[data-part]')

/** Whether a text is written there. */
export const isWriting = (target: EventTarget) => (target as Element).closest('[data-editing]') !== null

/** Whether it is about a menu or a dialog over the board, which React tells the board of too. */
export const isElsewhere = (board: HTMLElement, { target }: { readonly target: EventTarget }) =>
  !board.contains(target as Node)
