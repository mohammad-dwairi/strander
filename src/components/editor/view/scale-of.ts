/** How much larger an element is drawn than it is, as on a canvas that is zoomed: what is measured on screen is that much larger. */
export const scaleOf = (element: Element | null) =>
  element instanceof HTMLElement && element.offsetWidth > 0
    ? element.getBoundingClientRect().width / element.offsetWidth || 1
    : 1;
