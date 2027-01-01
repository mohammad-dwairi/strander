import { find, mix, smooth } from '../scroll/timeline'
import { type Act } from '../stage'
import { type Leave, type Room, running } from '../strands'

/** In how many pieces the cable is drawn, so that each has points enough for its turns. */
const PIECES = 4

/** One cable from the window of the tours down to the agents. It goes behind each picture, or beside them on a phone. */
export const startParts = (thinner: (room: Room) => Room): Act[] => {
  const section = find('.tied')
  const frame = find('.tour .frame')
  const pictures = [...section.querySelectorAll<HTMLElement>('.part picture')]
  const texts = find('.wide > div', section)
  const card = find('.try .card')

  /** The heights at which the middle of the cable is somewhere, from the top, each with where that is. */
  const waysOf = (room: Room): readonly (readonly [number, number])[] => {
    const start = frame.getBoundingClientRect().bottom - 40
    const end = card.getBoundingClientRect()
    const goal = [end.top + 40, end.left + Math.min(70, end.width * 0.2)] as const
    if (room.width < 860) {
      const side = pictures[0].getBoundingClientRect().left / 2
      return [[start, room.width / 2], [texts.getBoundingClientRect().top - 20, side], [end.top - 90, side], goal]
    }
    const [words, more] = [...texts.children].map((text) => text.getBoundingClientRect())
    const first = (words.right + more.left) / 2
    const [left, right] = pictures.slice(-2).map((picture) => picture.getBoundingClientRect())
    const gutter = (left.right + right.left) / 2
    return [
      [start, first],
      [pictures[1].getBoundingClientRect().top + 80, first],
      [pictures[1].getBoundingClientRect().bottom - 40, gutter],
      [right.bottom, gutter],
      goal
    ]
  }

  const leavesOf = (room: Room): readonly Leave[] => {
    const isNarrow = room.width < 860
    // Beside the cable are all of them on a phone, and else the last two, one at each side.
    return pictures.slice(isNarrow ? 0 : -2).map((picture, index) => {
      const { left, right, top, height } = picture.getBoundingClientRect()
      const [enter, leave] = [top + height * 0.18, top + height * 0.84]
      const strand = [3, 2, 1, 4][index]
      return {
        isOf: (other) => other === strand,
        to: !isNarrow && index === 0 ? right - 50 : left + 50,
        share: (y) => smooth((y - enter) / 90) * smooth((leave - y) / 90)
      }
    })
  }

  return Array.from({ length: PIECES }, (_, piece) => ({
    section,
    isWhole: true,
    at: (whole) => {
      const room = thinner(whole)
      const ways = waysOf(room)
      const [[from], [until]] = [ways[0], ways[ways.length - 1]]
      const at = (y: number) => {
        const after = Math.max(
          1,
          ways.findIndex(([height]) => height >= y)
        )
        const [[y0, x0], [y1, x1]] = [ways[after - 1], ways[after]]
        return mix(x0, x1, smooth((y - y0) / (y1 - y0)))
      }
      const line = { at, top: mix(from, until, piece / PIECES), bottom: mix(from, until, (piece + 1) / PIECES), from }
      return { shape: running(room, line, leavesOf(room)) }
    }
  }))
}
