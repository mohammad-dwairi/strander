import { mix, smooth } from '../scroll/timeline'

/** A place in pixels from the top left of the window, and towards the person. */
export interface Place {
  x: number
  y: number
  z: number
}

/** What the strands are drawn into. */
export interface Room {
  readonly width: number
  readonly height: number
  /** Whether the window is higher than wide, as that of a phone. */
  readonly isNarrow: boolean
  /** How thick a strand is, from its middle. */
  readonly thick: number
  readonly seconds: number
  /** How far the cable was turned. */
  readonly spin: number
}

/** Where a point of a strand is, by the number of the strand and how far along it the point is, from 0 to 1. */
export type Shape = (strand: number, along: number, into: Place) => void

const { PI, sin, cos } = Math

/** Puts a strand where it lies in a cable: one in the middle, and six around it that touch it and each other. */
const aroundCable = (strand: number, angle: number, thick: number) => {
  const turn = angle + (strand - 1) * (PI / 3)
  const out = strand === 0 ? 0 : 2 * thick
  return { aside: cos(turn) * out, up: sin(turn) * out }
}

/** Loose, and in nobody's hands: beside the words, or below them on a phone. */
export const loose =
  ({ width, height, isNarrow, seconds }: Room): Shape =>
  (strand, along, into) => {
    const slow = seconds * 0.16
    const wide = sin(along * PI * (1.25 + strand * 0.22) + strand * 1.7 + slow)
    const small = sin(along * PI * 3.1 + strand * 2.3 - slow * 0.8)
    if (isNarrow) {
      into.x = width * (1.4 * along - 0.2)
      into.y = height * (0.82 + 0.1 * wide + 0.035 * small)
    } else {
      into.x = width * (0.79 + 0.15 * wide + 0.05 * small)
      into.y = height * (1.5 * along - 0.25 + 0.12 * sin(along * PI * 2.2 + strand * 1.1 + slow))
    }
    into.z = 150 * sin(along * PI * 2.1 + strand * 1.3)
  }

export interface End {
  readonly x: number
  readonly y: number
}

/** Each hangs by itself, with something at its end. */
export const hanging =
  ({ height, seconds }: Room, ends: readonly End[]): Shape =>
  (strand, along, into) => {
    const { x, y } = ends[strand]
    const sway = sin(seconds * 0.7 + strand * 1.9) * 9 + sin(along * PI * 1.6 + strand) * 16 * (1 - along)
    into.x = x + sway * along
    into.y = mix(-0.2 * height, y, along)
    into.z = 0
  }

/** What the machine does: loose strands go in at the left, and one cable comes out at the right. */
export const winding =
  ({ width, height, thick, spin }: Room, machine: End): Shape =>
  (strand, along, into) => {
    const x = mix(-0.12 * width, 1.12 * width, along)
    const apart = smooth((machine.x - thick * 2 - x) / (width * 0.5))
    const { aside, up } = aroundCable(strand, x / (thick * 5.2) - spin, thick)
    into.x = x
    into.y = machine.y + mix(aside, (strand - 3) * height * 0.15 + sin(x / 170 + strand * 2) * 14, apart)
    into.z = up * (1 - apart)
  }

/** From the names of a list to the window of the app, or straight down to it on a phone. */
export const leading =
  (starts: readonly End[], ends: readonly End[]): Shape =>
  (strand, along, into) => {
    const [start, end] = [starts[strand], ends[strand]]
    const isDown = start.x === end.x
    into.x = mix(start.x, end.x, along)
    into.y = mix(start.y, end.y, isDown ? along : smooth(along * 1.15))
    into.z = 0
  }

export interface Ring extends End {
  readonly radius: number
}

/** The cable, wound into a ring. */
export const coiled =
  ({ thick, spin }: Room, { x, y, radius }: Ring): Shape =>
  (strand, along, into) => {
    // A little more than once around, and in whole turns, so that the end of a strand lies in its beginning.
    const turn = along * PI * 2.006
    const { aside, up } = aroundCable(strand, turn * 7 - spin, thick)
    into.x = x + cos(turn) * (radius + aside)
    into.y = y + sin(turn) * (radius + aside)
    into.z = up
  }

/** The ring, but for the strand in its middle, which leads to one AI app. */
export const connected = (room: Room, ring: Ring, app: End): Shape => {
  const wound = coiled(room, ring)
  return (strand, along, into) => {
    if (strand > 0) {
      wound(strand, along, into)
      return
    }
    if (room.isNarrow) {
      // To the edge first and down there, so that it does not lie over the words.
      const edge = mix(app.x, room.width * 0.92, smooth(along * 3))
      into.x = mix(edge, ring.x, smooth(along * 2 - 1))
      into.y = mix(app.y, ring.y, smooth(along * 1.25 - 0.2))
      into.z = -room.thick * 3 * smooth(along * 3 - 2)
      return
    }
    into.x = mix(app.x, ring.x, along)
    into.y = mix(app.y, ring.y, smooth(along * 1.1)) + sin(along * PI * 2 + room.seconds) * 7 * (1 - along) * along * 4
    into.z = -room.thick * 3 * smooth(along * 3 - 2)
  }
}
