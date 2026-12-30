import { useLayoutEffect, useRef } from 'react'

import { glideFrom, type Place, type Places, placesOf } from './glide'

type Elements = ReadonlyMap<string, HTMLElement>

interface Dropped {
  readonly name: string
  readonly at?: Place
}

/** For how long a change may take to be drawn, in milliseconds. What comes later has nothing to do with it. */
const WAIT = 500

const isMoved = (places: Places, elements: Elements) =>
  [...placesOf(elements)].some(([name, { left, top }]) => {
    const from = places.get(name)
    return from !== undefined && (from.left !== left || from.top !== top)
  })

/** The elements on screen in a view that have a name in one of their data, such as `data-part`. */
export const namedIn = (view: ParentNode | null, data: string): Elements =>
  new Map(
    [...(view?.querySelectorAll<HTMLElement>(`[data-${data}]`) ?? [])]
      .filter((one) => one.getClientRects().length > 0)
      .map((one) => [one.getAttribute(`data-${data}`)!, one])
  )

/**
 * Lets what a view shows glide to its new places. The function that it gives is called just before the change, with what the
 * pointer let go, and where. Without a place, that one is where it goes at once, and only the others make room.
 */
export const useGlide = (find: () => Elements) => {
  const noted = useRef<{ readonly places: Places; readonly dropped?: Dropped; readonly at: number }>(undefined)
  useLayoutEffect(() => {
    if (!noted.current) {
      return
    }
    const { places, dropped, at } = noted.current
    if (performance.now() - at > WAIT) {
      noted.current = undefined
      return
    }
    const elements = find()
    if (isMoved(places, elements)) {
      noted.current = undefined
      const from = new Map(places)
      if (dropped?.at) {
        from.set(dropped.name, dropped.at)
      } else if (dropped) {
        from.delete(dropped.name)
      }
      glideFrom(from, elements, dropped?.name)
    }
  })
  return (dropped?: Dropped) => {
    noted.current = { places: placesOf(find()), dropped, at: performance.now() }
  }
}
