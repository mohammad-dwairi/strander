import { MOST_STEPS, withNew, without } from '@features/tours'
import type { CommandError } from '@ipc/types/command-error'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Tour } from '@ipc/types/tour'
import type { TourCode } from '@ipc/types/tour-code'
import { errorWords } from '@records/words'
import type { FrameState } from '../state'
import type { ItemWays } from './item-ways'

/** What a person writes of a tour, from wherever they are. */
export const tourWaysOf = (state: FrameState, { present }: ItemWays) => {
  const { records, asks, writings, tourSteps } = state
  /** Changes a tour that can be open nowhere, by what it is now. */
  const change = async (id: string, next: (tour: Tour) => Tour) => {
    let count = 0
    await writings.changeAt({ ...records.here, id }, (draft) => {
      if (draft.content.kind !== 'tour') {
        return draft
      }
      const { kind, ...tour } = draft.content
      const changed = next(tour)
      count = changed.steps.length
      return { ...draft, content: { kind, ...changed } }
    })
    return count
  }
  return {
    /** Shows a tour over the window, at a step, to write it. */
    writeTour: (id: string, step: number) => {
      asks.setAdded(undefined)
      tourSteps.goTo(id, step)
      tourSteps.write(id, true)
      present(id)
    },
    /** Puts a step about some lines at the end of a tour, whose words can come later. */
    addToTour: async (tour: ItemSummary, code: TourCode) => {
      let problem: string | undefined
      try {
        const step = await change(tour.id, (now) => {
          if (now.pull) {
            problem = 'leads through a pull request, and takes only lines of that.'
          } else if (now.steps.length >= MOST_STEPS) {
            problem = `has ${MOST_STEPS} steps, and takes no more.`
          }
          return problem ? now : withNew(now.steps.length, { title: '', text: '', code })(now)
        })
        asks.setAdded(problem ? { tour, problem: `“${tour.title}” ${problem}` } : { tour, step })
      } catch (error) {
        asks.setAdded({ tour, problem: errorWords(error as CommandError) })
      }
    },
    /** Takes such a step away again, unless somebody changed the tour since. */
    takeBack: ({ id }: Pick<ItemSummary, 'id'>, step: number) => {
      asks.setAdded(undefined)
      void change(id, (now) => (now.steps.length === step ? without(step)(now) : now))
    },
    newTourOf: (code: TourCode) => {
      asks.setNewIn(undefined)
      asks.setTourOf(code)
      asks.setDialog('new-tour')
    }
  }
}
