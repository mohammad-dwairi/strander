/** The scale that a step nearer or farther away leads to, and the one at which everything is as large as it is. */
export const zoomSteps = {
  in: (scale: number) => scale * 1.25,
  out: (scale: number) => scale / 1.25,
  reset: () => 1
}
