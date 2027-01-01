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

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Whether the person asked for less motion. Then the strands stand still. */
export const isCalm = () => calm.matches

/** A number that goes softly to where it is sent, frame by frame. */
export const startGliding = (begins: number) => {
  let value = begins
  let before = 0
  return (goal: number) => {
    const now = performance.now()
    const passed = Math.min((now - before) / 1000, 0.1)
    before = now
    value = isCalm() || Math.abs(goal - value) < 0.001 ? goal : mix(value, goal, 1 - Math.exp(-8 * passed))
    return value
  }
}

/** Finds what the page is known to have. */
export const find = <Kind extends Element = HTMLElement>(selector: string, within: ParentNode = document): Kind => {
  const found = within.querySelector<Kind>(selector)
  if (!found) {
    throw new Error(`The page has no ${selector}.`)
  }
  return found
}

/** What a press has changed is seen, also where the window is too low for it. What is in sight stays where it is. */
export const bringIntoView = (element: HTMLElement) => {
  element.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'instant' : 'smooth' })
}
