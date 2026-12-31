import { isCalm, mix, smooth } from '../scroll/timeline'
import { type Drawing, startDrawing } from './drawing'
import { POINTS, STRANDS } from './shaders'
import { type Place, type Room, type Shape } from './shapes'

export * from './shapes'

/** What is to be seen of the strands at a moment. */
export interface Scene {
  readonly shape: Shape
  /** How thick and how bright a strand is, each beside 1. */
  readonly look?: (strand: number) => { readonly thick: number; readonly lit: number }
  /** Whether the strands get out of the way of the pointer. */
  readonly isShy?: boolean
}

export interface Strands {
  /** Empties the picture, before the scenes of a moment are drawn. */
  readonly begin: (room: Room) => void
  readonly draw: (room: Room, scene: Scene, grown: number) => void
}

const one: Place = { x: 0, y: 0, z: 0 }
const pointer = { x: -1e4, y: -1e4 }

const goal = { x: -1e4, y: -1e4 }

window.addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
  if (pointerType === 'mouse' && !isCalm()) {
    goal.x = clientX
    goal.y = clientY
  }
})

/** The strands feel the pointer a little late, so that a quick hand does not make them jump. */
const followPointer = () => {
  const share = pointer.x < -9e3 ? 1 : 0.06
  pointer.x = mix(pointer.x, goal.x, share)
  pointer.y = mix(pointer.y, goal.y, share)
}

const pushAway = (place: Place) => {
  const [x, y] = [place.x - pointer.x, place.y - pointer.y]
  const far = Math.hypot(x, y) + 1
  const push = 30 * Math.exp(-(far * far) / 40_000)
  place.x += (x / far) * push
  place.y += (y / far) * push
  place.z += push
}

const placeOf = ({ shape, isShy }: Scene, strand: number, along: number) => {
  shape(strand, along, one)
  if (isShy) {
    pushAway(one)
  }
  return one
}

/** Where a strand ends at a moment, for what hangs on it. */
export const endOf = (scene: Scene, strand: number): Readonly<Place> => ({ ...placeOf(scene, strand, 1) })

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
    const there = smooth(grown * 1.6 - (strand / STRANDS) * 0.6) * 1.01
    looks.set([thick * room.thick, lit, there, room.seconds * 0.55 + strand * 1.4], strand * 4)
  }
}

/**
 * Puts the picture under the window, with room above and below it, and says how far the window is below its top. It is a part of
 * the page and not fixed, so that a finger or a wheel moves the strands and the words as one, also before the next frame.
 */
const placeUnderWindow = (canvas: HTMLCanvasElement) => {
  const { scrollY, innerHeight } = window
  const lowest = document.body.offsetHeight - canvas.clientHeight
  const top = Math.max(0, Math.min(lowest, Math.round(scrollY - (canvas.clientHeight - innerHeight) / 2)))
  canvas.style.transform = `translateY(${top}px)`
  return scrollY - top
}

/** Gets the seven strands ready, each in the colour that Strander gives to a kind of thing. */
export const startStrands = (canvas: HTMLCanvasElement): Strands => {
  const style = getComputedStyle(document.documentElement)
  const colours = Array.from({ length: STRANDS }, (_, strand) => style.getPropertyValue(`--strand-${strand}`).trim())
  const drawing = startDrawing(canvas, colours, style.getPropertyValue('--stage').trim())
  return {
    begin: ({ width, height }) => {
      followPointer()
      drawing?.begin({ width, height, below: placeUnderWindow(canvas) })
    },
    draw: (room, scene, grown) => {
      if (drawing) {
        fill(drawing, room, scene, grown)
        drawing.draw()
      }
    }
  }
}
