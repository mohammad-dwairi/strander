import { find, mix, smooth } from '../scroll/timeline'
import { type Act } from '../stage'
import { type Room, running } from '../strands'
import { startParts } from './parts'

/** The strand that leads to each of the things that agents do. */
const STRAND_OF_DEED = [2, 3, 1, 4, 5, 0]

/** The example of an agent that asks: an answer is written down, and can be taken back. */
const startExample = () => {
  const example = find('.try')
  const [state, done, text] = ['.state', '.done', '.text'].map((name) => find(name, example))
  const undo = find<HTMLButtonElement>('.undo', example)
  const answers = [...example.querySelectorAll<HTMLButtonElement>('[data-answer]')]
  const written = find('.written', example)
  written.inert = true

  for (const answer of answers) {
    answer.addEventListener('click', () => {
      text.textContent = answer.dataset.answer ?? ''
      example.dataset.state = 'wrote'
      state.textContent = 'Finished'
      done.textContent = `You said: ${answer.textContent.trim()}. It is in the document now.`
      written.inert = false
      undo.focus({ preventScroll: true })
    })
  }

  undo.addEventListener('click', () => {
    example.dataset.state = 'asks'
    state.textContent = 'Waits for you'
    done.textContent = ''
    written.inert = true
    answers[0].focus({ preventScroll: true })
  })
}

/** The cable beside pictures and words is thinner than the one on the first screen. */
const thinner = (room: Room): Room => ({ ...room, thick: room.thick * (room.isNarrow ? 0.62 : 0.8) })

/** A cable leads from the document of the example down past all that agents do, and each picture has a strand of it. */
export const startAgents = (): Act[] => {
  startExample()
  const paper = find('.paper')
  const deeds = [...document.querySelectorAll<HTMLElement>('.deeds > li')]
  const pictures = deeds.map((deed) => find('picture', deed))

  const spineOf = ({ width }: Room) => {
    const { left } = pictures[0].getBoundingClientRect()
    return width < 860 ? left / 2 : left - Math.min(40, width * 0.028)
  }

  /** Where the straight part of the cable begins: beside the first picture, or above the first words where these are over it. */
  const words = find('h3', deeds[0])
  const beginning = () =>
    Math.min(
      pictures[0].getBoundingClientRect().top,
      window.innerWidth < 860 ? words.getBoundingClientRect().top : Infinity
    )

  const lead: Act = {
    section: find('.agents'),
    isWhole: true,
    at: (whole) => {
      const room = thinner(whole)
      const { left, bottom, width } = paper.getBoundingClientRect()
      const end = beginning()
      const [from, to] = [left + Math.min(110, width * 0.3), spineOf(room)]
      const at = (y: number) => mix(from, to, smooth((y - bottom) / (end - bottom)))
      return { shape: running(room, { at, top: bottom - 60, bottom: end, from: end }) }
    }
  }

  return [
    ...startParts(thinner),
    lead,
    ...deeds.map((deed, index): Act => ({
      section: deed,
      isWhole: true,
      at: (whole) => {
        const room = thinner(whole)
        const { top, bottom } = deed.getBoundingClientRect()
        const picture = pictures[index].getBoundingClientRect()
        const isLast = index === deeds.length - 1
        const spine = spineOf(room)
        const [enter, leave] = [picture.top + picture.height * 0.16, picture.bottom - picture.height * 0.12]
        const share = (y: number) => smooth((y - enter) / 90) * (isLast ? 1 : smooth((leave - y) / 90))
        return {
          shape: running(
            room,
            {
              at: () => spine,
              top: index === 0 ? beginning() : top,
              bottom: isLast ? leave : bottom,
              from: beginning()
            },
            [{ isOf: (strand) => isLast || strand === STRAND_OF_DEED[index], to: picture.left + 50, share }]
          )
        }
      }
    }))
  ]
}
