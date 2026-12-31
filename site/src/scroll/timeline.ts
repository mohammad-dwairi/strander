export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))

export const mix = (from: number, to: number, share: number) => from + (to - from) * share

/** Slow at both ends. */
export const smooth = (share: number) => {
  const inside = clamp(share)
  return inside * inside * (3 - 2 * inside)
}

/** The same, and gentler still where it begins and ends: for what crosses the whole window. */
export const smoother = (share: number) => {
  const inside = clamp(share)
  return inside ** 3 * (inside * (inside * 6 - 15) + 10)
}

/** How far a value is on its way from one point to another, from 0 to 1. */
export const between = (value: number, from: number, to: number) => clamp((value - from) / (to - from))

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Whether the person asked for less motion. Then each scene stands still, and the next one takes its place at once. */
export const isCalm = () => calm.matches

/** The share of a change, which is all or nothing for a person who wants no motion. */
export const change = (value: number, from: number, to: number) => {
  const share = between(value, from, to)
  return isCalm() ? Math.round(share) : smooth(share)
}

/** The same for words that come or go around a change of the strands: without motion they take that change's place. */
export const around = (value: number, [from, to]: readonly number[], [begins, ends]: readonly number[]) =>
  isCalm() ? change(value, begins, ends) : change(value, from, to)

/** How many heights of the window an act was scrolled. */
export const scrolledIn = (act: HTMLElement) => -act.getBoundingClientRect().top / window.innerHeight

/** Finds what the page is known to have. */
export const find = <Kind extends Element = HTMLElement>(selector: string, within: ParentNode = document): Kind => {
  const found = within.querySelector<Kind>(selector)
  if (!found) {
    throw new Error(`The page has no ${selector}.`)
  }
  return found
}

/** Shows as much of an element as it has a share, and takes it out of the reach of the keyboard when that is nothing. */
export const show = (element: HTMLElement, share: number, shift = 0) => {
  element.style.opacity = String(share)
  element.style.visibility = share < 0.01 ? 'hidden' : 'visible'
  element.style.translate = isCalm() ? 'none' : `0 ${shift}px`
}
