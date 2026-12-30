/** What moves is quick at first and soft at the end. The same is in `--ease`. */
export const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

/** Whether the person asked their Mac for less motion. Nothing moves then. */
export const isStill = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true
