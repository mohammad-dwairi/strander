import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { type End, endOf, parting, type Room } from '../strands'

/** The strand that each of the notes hangs on, and where all of them end: from the left, and from the top of the room for them. */
const STRAND_OF_NOTE = [1, 0, 2, 3, 5]
const ENDS = [
  [0.32, 0.72],
  [0.12, 0.42],
  [0.53, 0.46],
  [0.74, 0.78],
  [0.43, 0.3],
  [0.9, 0.5],
  [0.64, 0.34]
]
const ENDS_NARROW = [
  [0.72, 0.13],
  [0.24, 0.26],
  [0.64, 0.4],
  [0.27, 0.56],
  [0.06, 0.1],
  [0.7, 0.72],
  [0.94, 0.2]
]

/** The first words, and the notes below them, on the ends of the same strands. */
export const startOpen = (): Act => {
  const section = find('.act.open')
  const list = find('.notes', section)
  const notes = [...list.querySelectorAll<HTMLElement>('li')]

  const endsOf = ({ width, isNarrow }: Room): End[] => {
    const { top, height } = list.getBoundingClientRect()
    return (isNarrow ? ENDS_NARROW : ENDS).map(([x, y]) => ({ x: x * width, y: top + y * height }))
  }

  return {
    section,
    at: (room) => {
      const scene = { shape: parting(room, section.getBoundingClientRect().top, endsOf(room)), isShy: true }
      const { top } = list.getBoundingClientRect()
      notes.forEach((note, index) => {
        const { x, y } = endOf(scene, STRAND_OF_NOTE[index])
        note.style.translate = `calc(${x}px - 50%) ${y - top - 3}px`
      })
      return scene
    }
  }
}
