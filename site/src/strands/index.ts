import { isCalm, mix, smooth } from '../scroll/timeline'
import { type Drawing, startDrawing } from './drawing'
import { POINTS, STRANDS } from './shaders'
import { type Place, type Room, type Shape } from './shapes'

export * from './shapes'

/** What is to be seen of the strands at a moment. */
export interface Scene {
  readonly from: Shape
  readonly to?: Shape
  /** How far they are from the one shape to the other. */
  readonly share?: number
  /** How thick and how bright a strand is, each beside 1. */
  readonly look?: (strand: number) => { readonly thick: number; readonly lit: number }
  /** How far the ends are held apart on the way, so that they stay out of sight. */
  readonly reach?: number
  /** Whether the strands get out of the way of the pointer. */
  readonly isShy?: boolean
}

export interface Strands {
  readonly draw: (room: Room, scene: Scene, grown: number) => void
  readonly clear: () => void
}

const one: Place = { x: 0, y: 0, z: 0 }
const other: Place = { x: 0, y: 0, z: 0 }
const pointer = { x: -1e4, y: -1e4 }

window.addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
  if (pointerType === 'mouse' && !isCalm()) {
    pointer.x += (clientX - pointer.x) * (pointer.x < -9e3 ? 1 : 0.35)
    pointer.y += (clientY - pointer.y) * (pointer.y < -9e3 ? 1 : 0.35)
  }
})

const pushAway = (place: Place) => {
  const [x, y] = [place.x - pointer.x, place.y - pointer.y]
  const far = Math.hypot(x, y) + 1
  const push = 70 * Math.exp(-(far * far) / 26_000)
  place.x += (x / far) * push
  place.y += (y / far) * push
  place.z += push
}

const placeOf = ({ from, to, share = 0, reach = 0, isShy }: Scene, strand: number, along: number) => {
  // One strand goes before the next, and the front of each before its end, as when something pulls at them.
  const moved = to ? smooth(share * 1.8 - 0.4 * along - 0.4 * (strand / STRANDS)) : 0
  if (moved < 1) {
    from(strand, along, one)
  }
  if (to && moved > 0) {
    to(strand, along, other)
    one.x =
      moved === 1 ? other.x : mix(one.x, other.x, moved) + (2 * along - 1) ** 3 * Math.sin(moved * Math.PI) * reach
    one.y = moved === 1 ? other.y : mix(one.y, other.y, moved)
    one.z = moved === 1 ? other.z : mix(one.z, other.z, moved)
  }
  if (isShy) {
    pushAway(one)
  }
  return one
}

const fill = ({ points, looks }: Drawing, room: Room, scene: Scene, grown: number) => {
  for (let strand = 0; strand < STRANDS; strand++) {
    let [length, x, y, z] = [0, 0, 0, 0]
    for (let point = 0; point < POINTS; point++) {
      const place = placeOf(scene, strand, point / (POINTS - 1))
      length += point === 0 ? 0 : Math.hypot(place.x - x, place.y - y, place.z - z)
      ;({ x, y, z } = place)
      points.set([x, y, z, length], (strand * POINTS + point) * 4)
    }
    const { thick, lit } = scene.look?.(strand) ?? { thick: 1, lit: 1 }
    looks.set([thick * room.thick, lit, smooth(grown * 1.6 - (strand / STRANDS) * 0.6) * 1.01, 0], strand * 4)
  }
}

/** Gets the seven strands ready, each in the colour that Strander gives to a kind of thing. */
export const startStrands = (canvas: HTMLCanvasElement): Strands => {
  const style = getComputedStyle(document.documentElement)
  const colours = Array.from({ length: STRANDS }, (_, strand) => style.getPropertyValue(`--strand-${strand}`).trim())
  const drawing = startDrawing(canvas, colours, style.getPropertyValue('--stage').trim())
  return {
    draw: (room, scene, grown) => {
      if (drawing) {
        fill(drawing, room, scene, grown)
        drawing.draw(room.width, room.height)
      }
    },
    clear: () => drawing?.clear()
  }
}
