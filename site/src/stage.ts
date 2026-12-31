import { isCalm, scrolledIn, smooth } from './scroll/timeline'
import { type Room, type Scene, type Strands } from './strands'

/** A part of the page that stands still while the person scrolls, and in which the strands do something. */
export interface Act {
  readonly section: HTMLElement
  /** Whether a sheet lies over it when it begins. */
  readonly beginsCovered: boolean
  /** Whether it goes away with the page, and no sheet slides over its end. */
  readonly isLast?: boolean
  /** Puts everything where it is at that point, in heights of the window, and says what the strands do. */
  readonly at: (scrolled: number, room: Room) => Scene
}

const roomNow = (seconds: number): Room => {
  const { innerWidth, innerHeight, scrollY } = window
  const isNarrow = innerWidth < 860 && innerWidth < innerHeight
  return {
    width: document.documentElement.clientWidth,
    height: innerHeight,
    isNarrow,
    thick: Math.min(innerWidth * 0.011 + 5, innerHeight * 0.022),
    seconds: isCalm() ? 0 : seconds,
    spin: isCalm() ? 0 : seconds * 0.35 + scrollY / 260
  }
}

/** Which act is in sight. A sheet covers the end of one, and the beginning of most. */
const actInSight = (acts: readonly Act[]) => {
  for (const act of acts) {
    const scrolled = scrolledIn(act.section)
    const end = act.section.offsetHeight / window.innerHeight
    if (scrolled > (act.beginsCovered ? 0 : -1) && scrolled < (act.isLast ? end : end - 1)) {
      return { act, scrolled }
    }
  }
  return null
}

/** Draws the act in sight, for as long as there is one and the page is looked at. */
export const startStage = (strands: Strands, acts: readonly Act[]) => {
  const began = performance.now()
  let lastDrawn = ''
  const draw = (now: number) => {
    requestAnimationFrame(draw)
    const sight = actInSight(acts)
    // Without motion the same place looks the same, and is drawn once.
    const here = `${window.scrollY} ${window.innerWidth} ${window.innerHeight}`
    if (!sight || (isCalm() && here === lastDrawn)) {
      return
    }
    lastDrawn = here
    const seconds = (now - began) / 1000
    const room = roomNow(seconds)
    strands.draw(room, sight.act.at(sight.scrolled, room), isCalm() ? 1 : smooth(seconds / 2.2))
  }
  requestAnimationFrame(draw)
}
