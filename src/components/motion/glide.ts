import { EASE, isStill } from './still'

/** How long something takes to its new place, in milliseconds. */
const TIME = 220

export type Place = Pick<DOMRect, 'left' | 'top'>

/** Where each element is, by its name. */
export type Places = ReadonlyMap<string, Place>

export const placesOf = (elements: ReadonlyMap<string, HTMLElement>): Places =>
  new Map([...elements].map(([name, element]) => [name, element.getBoundingClientRect()]))

/**
 * Lets each element glide from where it was to where it stands now, the one that was dropped over the others. A new move ends
 * the one before.
 */
export const glideFrom = (places: Places, elements: ReadonlyMap<string, HTMLElement>, dropped?: string) => {
  if (isStill()) {
    return
  }
  for (const element of elements.values()) {
    element.getAnimations?.().forEach((animation) => animation.cancel())
  }
  for (const [name, element] of elements) {
    const from = places.get(name)
    const to = element.getBoundingClientRect()
    if (from && (from.left !== to.left || from.top !== to.top)) {
      const zIndex = name === dropped ? 1 : 0
      element.animate(
        [
          { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`, zIndex },
          { transform: 'none', zIndex }
        ],
        { duration: TIME, easing: EASE }
      )
    }
  }
}
