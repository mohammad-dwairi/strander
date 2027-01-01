import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { type End, gathered, type Room } from '../strands'

/** The strand that each of the notes hangs on, and where all of them are: from the left, and from the top of the room for them. */
const STRAND_OF_NOTE = [1, 0, 2, 3, 5]
const PLACES = [
  [0.3, 0.72],
  [0.12, 0.4],
  [0.51, 0.52],
  [0.7, 0.8],
  [0.42, 0.24],
  [0.9, 0.44],
  [0.63, 0.24]
]
const PLACES_NARROW = [
  [0.72, 0.13],
  [0.24, 0.26],
  [0.64, 0.42],
  [0.27, 0.6],
  [0.06, 0.1],
  [0.7, 0.78],
  [0.94, 0.2]
]

/** The first words, the notes below them that hang on the strands, and the icon that winds these into one. */
export const startOpen = (page: ParentNode, isPhone = false): Act => {
  const section = find('.open', page)
  const list = find('.notes', section)
  const notes = [...list.querySelectorAll<HTMLElement>('li')]
  const tile = find('.wound .tile', section)

  const placesOf = ({ width, isNarrow }: Room): End[] => {
    const { top, height } = list.getBoundingClientRect()
    return (isNarrow ? PLACES_NARROW : PLACES).map(([x, y]) => ({ x: x * width, y: top + y * height }))
  }

  return {
    section,
    at: (whole) => {
      // A phone on its side has the strands below the words too.
      const room = isPhone ? { ...whole, isNarrow: true } : whole
      const places = placesOf(room)
      const { top } = list.getBoundingClientRect()
      notes.forEach((note, index) => {
        const { x, y } = places[STRAND_OF_NOTE[index]]
        note.style.translate = `calc(${x + Math.sin(room.seconds * 0.45 + STRAND_OF_NOTE[index] * 1.9) * 5}px - 50%) ${y - top - 3}px`
      })
      const icon = tile.getBoundingClientRect()
      const machine = { x: icon.left + icon.width / 2, top: icon.top, bottom: icon.bottom }
      return {
        shape: gathered(
          room,
          room.isNarrow ? top + 10 - room.height * 0.76 : section.getBoundingClientRect().top,
          places,
          machine
        )
      }
    }
  }
}
