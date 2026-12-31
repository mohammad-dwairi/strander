import { between, isCalm, mix, scrolledIn, smooth } from './scroll/timeline'
import { type Room, type Scene, type Strands } from './strands'

/** A part of the page that stands still while the person scrolls, and in which the strands do something. */
export interface Act {
  readonly section: HTMLElement
  /** What stands still in it. */
  readonly hold: HTMLElement
  /** Whether a sheet lies over it when it begins. */
  readonly beginsCovered: boolean
  /** Whether it goes away with the page, and no sheet slides over its end. */
  readonly isLast?: boolean
  /** Puts everything where it is at that point, in heights of the window, and says what the strands do. The point follows
   * the page a little late, so that a step of a wheel becomes one soft move. */
  readonly at: (scrolled: number, room: Room) => Scene
}

const roomNow = (seconds: number, top: number, lit: number): Room => {
  const { innerWidth, innerHeight } = window
  const isNarrow = innerWidth < 860 && innerWidth < innerHeight
  return {
    width: document.documentElement.clientWidth,
    height: innerHeight,
    isNarrow,
    thick: Math.min(innerWidth * 0.0016 + 1.9, innerHeight * 0.0055),
    lit,
    seconds: isCalm() ? 0 : seconds,
    spin: isCalm() ? 0 : seconds * 0.16 + top / 420
  }
}

/** Which act is in sight. A sheet covers the end of one, and the beginning of most. */
const actInSight = (acts: readonly Act[]) => {
  for (const act of acts) {
    const scrolled = scrolledIn(act.section)
    const end = act.section.offsetHeight / window.innerHeight
    if (scrolled > (act.beginsCovered ? 0 : -1) && scrolled < (act.isLast ? end : end - 1)) {
      return { act, scrolled, end }
    }
  }
  return null
}

/** How fast the scenes come after the page, for each second, and from how many heights of the window on they jump. */
const FOLLOWS = 7
const JUMPS = 1.5

/** Where the scenes are on their way after the page. */
const startFollowing = () => {
  let [top, before] = [window.scrollY, 0]
  return (now: number) => {
    const passed = Math.min((now - before) / 1000, 0.1)
    before = now
    const left = window.scrollY - top
    const isThere = isCalm() || Math.abs(left) < 0.2 || Math.abs(left) > JUMPS * window.innerHeight
    top = isThere ? window.scrollY : top + left * (1 - Math.exp(-FOLLOWS * passed))
    return top
  }
}

/** An act is dimmer while a sheet lies over a part of it, so that it goes and comes softly and not at a hard edge. */
const lightOf = ({ beginsCovered, isLast }: Act, scrolled: number, end: number) => {
  const comes = beginsCovered ? smooth(between(scrolled, 0.1, 0.9)) : 1
  const goes = isLast ? 0 : smooth(between(scrolled, end - 1.9, end - 1.05))
  return isCalm() ? 1 : mix(0.12, 1, comes * (1 - goes))
}

/** Draws the act in sight, for as long as there is one and the page is looked at. */
export const startStage = (strands: Strands, acts: readonly Act[]) => {
  const began = performance.now()
  const follow = startFollowing()
  let lastDrawn = ''
  const draw = (now: number) => {
    requestAnimationFrame(draw)
    const top = follow(now)
    const sight = actInSight(acts)
    // Without motion the same place looks the same, and is drawn once.
    const here = `${window.scrollY} ${window.innerWidth} ${window.innerHeight}`
    if (!sight || (isCalm() && here === lastDrawn)) {
      return
    }
    lastDrawn = here
    const seconds = (now - began) / 1000
    const { act, scrolled, end } = sight
    const lit = lightOf(act, scrolled, end)
    const room = roomNow(seconds, top, lit)
    act.hold.style.opacity = String(lit)
    const late = (window.scrollY - top) / window.innerHeight
    strands.draw(room, act.at(scrolled - late, room), isCalm() ? 1 : smooth(seconds / 3))
  }
  requestAnimationFrame(draw)
}
