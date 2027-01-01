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

/** How far a cable is turned on its way: the same at the same place of the page, so that two pieces of it meet. */
const turnAt = (way: number, { thick, spin }: Room) => way / (thick * 5.2) - spin

/** The strands of the first screen, each past its note and down into the machine. */
export const gathered = (
  room: Room,
  top: number,
  notes: readonly End[],
  machine: { readonly x: number; readonly top: number; readonly bottom: number }
): Shape => {
  const loose = parting(room, top, notes)
  const toNote = 0.55
  return (strand, along, into) => {
    if (along <= toNote) {
      loose(strand, along / toNote, into)
      return
    }
    const end = notes[strand]
    const middle = (machine.top + machine.bottom) / 2
    into.y = mix(end.y, middle, (along - toNote) / (1 - toNote))
    const near = smoother(((into.y - end.y) / (machine.top - end.y)) * 1.02)
    const { aside, up } = aroundCable(strand, turnAt(into.y - middle, room), room.thick)
    const wound = near ** 5
    const sway = sin(room.seconds * 0.45 + strand * 1.9) * 5 * (1 - near)
    into.x = mix(end.x + sway, machine.x, near) + aside * wound
    into.z = up * wound
  }
}

export interface Line {
  /** Where the middle of the cable is at each height. */
  readonly at: (y: number) => number
  readonly top: number
  readonly bottom: number
  /** From where its turns are counted. */
  readonly from: number
}

/** A cable from the top to the bottom. */
export const running =
  (room: Room, { at, top, bottom, from }: Line): Shape =>
  (strand, along, into) => {
    const y = mix(top, bottom, along)
    const { aside, up } = aroundCable(strand, turnAt(y - from, room), room.thick)
    // Across the cable, also where it goes aside.
    const lean = (at(y + 1) - at(y - 1)) / 2
    const across = aside / Math.hypot(1, lean)
    into.x = at(y) + across
    into.y = y - lean * across
    into.z = up
  }

/** A cable from one thing to another, beside it or below it. */
export const between =
  (room: Room, from: End, to: End, isDown = Math.abs(to.y - from.y) > Math.abs(to.x - from.x)): Shape =>
  (strand, along, into) => {
    const { aside, up } = aroundCable(
      strand,
      turnAt(along * Math.hypot(to.x - from.x, to.y - from.y), room),
      room.thick
    )
    into.x = mix(from.x, to.x, isDown ? smooth(along) : along) + (isDown ? aside : 0)
    into.y = mix(from.y, to.y, isDown ? along : smooth(along)) + (isDown ? 0 : aside)
    into.z = up
  }
