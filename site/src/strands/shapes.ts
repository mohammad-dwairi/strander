import { mix, smooth, smoother } from '../scroll/timeline'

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
  /** How bright the strands are: less while a sheet lies over a part of them. */
  readonly lit: number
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

/**
 * Loose, and in nobody's hands: a wide band of strands beside one another that turns slowly on itself, beside the words, or
 * below them on a phone.
 */
export const loose =
  ({ width, height, isNarrow, seconds }: Room): Shape =>
  (strand, along, into) => {
    const slow = seconds * 0.09
    const turn = along * PI * 1.5 + strand * 0.16 + slow
    const aside = (strand - 3) * (isNarrow ? height * 0.022 : width * 0.042)
    const bend = sin(along * PI * 1.5 + 0.5 + slow * 0.7)
    if (isNarrow) {
      into.x = width * (1.4 * along - 0.2)
      into.y = height * (0.82 + 0.06 * bend) + aside * cos(turn)
    } else {
      into.x = width * (0.79 + 0.085 * bend) + aside * cos(turn)
      into.y = height * (1.5 * along - 0.25)
    }
    into.z = aside * sin(turn) * 1.6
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
    const sway = sin(seconds * 0.45 + strand * 1.9) * 5 + sin(along * PI * 1.2 + strand) * 10 * (1 - along)
    into.x = x + sway * along
    into.y = mix(-0.2 * height, y, along)
    into.z = 0
  }

/**
 * What the machine does: loose strands go in at the left, and one cable comes out at the right. How tight it is, from 0 to 1,
 * is for the way there and back, on which a strand that is not in the cable yet would only tremble.
 */
export const winding =
  ({ width, height, thick, spin }: Room, machine: End, tight: number): Shape =>
  (strand, along, into) => {
    const x = mix(-0.12 * width, 1.12 * width, along)
    const apart = smoother((machine.x - thick * 2 - x) / (width * 0.56))
    const { aside, up } = aroundCable(strand, x / (thick * 5.2) - spin, thick)
    const wound = tight * (1 - apart) ** 6
    into.x = x
    into.y = machine.y + aside * wound + (strand - 3) * height * 0.13 * apart
    into.z = up * wound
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
    into.y =
      mix(app.y, ring.y, smooth(along * 1.1)) + sin(along * PI * 2 + room.seconds * 0.6) * 4 * (1 - along) * along * 4
    into.z = -room.thick * 3 * smooth(along * 3 - 2)
  }
}
