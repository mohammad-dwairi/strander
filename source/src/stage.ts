import { isCalm } from './scroll/timeline'
import { type Room, type Scene, type Strands } from './strands'

/** A part of the page in which the strands do something. It moves with the page like any other. */
export interface Act {
  readonly section: Pick<HTMLElement, 'getBoundingClientRect'>
  /** Whether its strands are there from the start, because they go on from those of another act. */
  readonly isWhole?: boolean
  /** Puts what hangs on the strands where it is now, and says what they do. */
  readonly at: (room: Room) => Scene
}

const roomNow = (seconds: number): Room => {
  // Not the height of the window, which changes on a phone when the bar of the browser goes and comes.
  const { clientWidth: width, clientHeight: height } = document.documentElement
  return {
    width,
    height,
    isNarrow: width < 860 && width < height,
    thick: Math.min(width * 0.0016 + 1.9, height * 0.0055),
    seconds: isCalm() ? 0 : seconds,
    spin: isCalm() ? 0 : seconds * 0.3
  }
}

/** Draws the strands of each act in sight, for as long as the page is looked at. Answers how more acts are added. */
export const startStage = (strands: Strands) => {
  const acts: Act[] = []
  const began = performance.now()
  /** When each act was seen first. Its strands grow from then on. */
  const seen = new Map<Act, number>()
  const draw = (now: number) => {
    requestAnimationFrame(draw)
    const seconds = (now - began) / 1000
    const room = roomNow(seconds)
    const inSight = acts.filter(({ section }) => {
      const { top, bottom } = section.getBoundingClientRect()
      return top < room.height && bottom > 0
    })
    if (inSight.length === 0) {
      return
    }
    strands.begin(room)
    for (const act of inSight) {
      const { top, bottom } = act.section.getBoundingClientRect()
      if (!seen.has(act) && top < room.height * 0.7 && bottom > room.height * 0.3) {
        seen.set(act, seconds)
      }
      const since = seconds - (seen.get(act) ?? seconds)
      const scene = act.at(room)
      strands.draw(room, scene, isCalm() || act.isWhole ? 1 : since / 2.4)
    }
  }
  requestAnimationFrame(draw)
  return (more: readonly Act[]) => {
    acts.push(...more)
  }
}
