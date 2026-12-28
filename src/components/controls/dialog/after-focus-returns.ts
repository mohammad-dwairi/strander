/** How many frames a closed dialog has at most to give the focus back. */
const MOST = 10

/**
 * Does something with the focus once a dialog that was just closed gave it back. That is a frame or two later, and would
 * take it away again from whatever has it before. When what had the focus is gone, nothing gets it back.
 */
export const afterFocusReturns = (then: () => void, left = MOST) => {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body && left > 0) {
      afterFocusReturns(then, left - 1)
    } else {
      requestAnimationFrame(then)
    }
  })
}
