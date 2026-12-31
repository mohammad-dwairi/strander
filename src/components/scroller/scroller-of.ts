/** What scrolls around an element, such as the page that a text is on. */
export const scrollerOf = (element: Element): Element | undefined => {
  for (let around = element.parentElement; around; around = around.parentElement) {
    if (getComputedStyle(around).overflowY === 'auto') {
      return around
    }
  }
  return undefined
}
