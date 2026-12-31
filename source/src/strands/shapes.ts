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

export interface End {
  readonly x: number
  readonly y: number
}

/**
 * Loose at first, a wide band of strands beside one another that turns slowly on itself, and then apart, each with something
 * at its end. The band is beside the words of the first screen, which begins at `top`, or below them on a phone.
 */
export const parting =
  ({ width, height, isNarrow, seconds }: Room, top: number, ends: readonly End[]): Shape =>
  (strand, along, into) => {
    const end = ends[strand]
    const sway = sin(seconds * 0.45 + strand * 1.9) * 5
    const slow = seconds * 0.09
    if (isNarrow) {
      // In from the right, and down to its end.
      const aside = (strand - 3) * height * 0.016 * cos(along * PI * 1.4 + slow)
      into.x = mix(width * 1.3, end.x + sway, sin((along * PI) / 2) ** 1.4)
      into.y = mix(top + height * 0.76 + aside, end.y, along ** 2.2)
      into.z = (strand - 3) * 14 * sin(along * PI) * sin(along * PI * 1.4 + slow)
      return
    }
    const y = mix(top - height * 0.15, end.y, along)
    const down = (y - top) / height
    const turn = down * PI + strand * 0.16 + slow + 0.6
    const aside = (strand - 3) * width * 0.042
    const apart = smoother((y - top - height * 0.62) / (end.y - top - height * 0.66))
    const band = width * (0.79 + 0.085 * sin(down * PI + 1.3 + slow * 0.7)) + aside * cos(turn)
    into.x = mix(band, end.x + sway, apart)
    into.y = y
    into.z = aside * sin(turn) * 1.6 * (1 - apart)
  }

/** What the machine does: loose strands go in at the left, and one cable comes out at the right. */
export const winding =
  ({ width, height, isNarrow, thick, spin }: Room, machine: End): Shape =>
  (strand, along, into) => {
    const x = mix(-0.12 * width, 1.12 * width, along)
    const apart = smoother((machine.x - thick * 2 - x) / (width * 0.56))
    const { aside, up } = aroundCable(strand, x / (thick * 5.2) - spin, thick)
    const wound = (1 - apart) ** 6
    into.x = x
    into.y = machine.y + aside * wound + (strand - 3) * height * (isNarrow ? 0.075 : 0.13) * apart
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

/** Up from below as a cable, beside a sheet of code, and then into the lines of it that are read, each strand at its own height. */
export const holding =
  ({ thick, spin }: Room, foot: End, edge: number, from: number, to: number): Shape =>
  (strand, along, into) => {
    // The strand at the left goes highest, so that none crosses another.
    const lane = foot.x + (strand - 3) * thick * 2.2
    const y = mix(from, to, strand / 6)
    const radius = edge - lane
    const straight = Math.max(0, foot.y - y - radius)
    const gone = along * (straight + (radius * PI) / 2)
    const { aside, up } = aroundCable(strand, gone / (thick * 5.2) - spin, thick)
    const wound = smooth((straight - gone) / (thick * 34))
    const turn = Math.max(0, gone - straight) / radius
    into.x = mix(lane, foot.x + aside, wound) + radius * (1 - cos(turn))
    into.y = foot.y - Math.min(gone, straight) - radius * sin(turn)
    into.z = up * wound
  }
