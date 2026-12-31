import type { Tour } from '@ipc/types/tour'
import type { TourCode } from '@ipc/types/tour-code'
import type { TourStep } from '@ipc/types/tour-step'
import { pinnedLinks } from '../pinned-links'

/** The most steps that a tour has, as the core has it. */
export const MOST_STEPS = 50

export type Change<Of> = (before: Of) => Of

export const blankStep: TourStep = { title: '', text: '', code: null }

/** Whether nobody has said anything in it yet. */
export const isWordless = ({ title, text }: TourStep) => !title.trim() && !text.trim()

export const isBlankStep = (step: TourStep) => isWordless(step) && !step.code

/** Changes the step with that number, from 1. */
export const withStep =
  (number: number, change: Change<TourStep>): Change<Tour> =>
  (tour) => ({ ...tour, steps: tour.steps.map((step, at) => (at === number - 1 ? change(step) : step)) })

/** Puts a new step behind the one with that number, or first for 0. */
export const withNew =
  (behind: number, step: TourStep = blankStep): Change<Tour> =>
  (tour) => ({ ...tour, steps: tour.steps.toSpliced(behind, 0, step) })

export const without =
  (number: number): Change<Tour> =>
  (tour) => ({ ...tour, steps: tour.steps.toSpliced(number - 1, 1) })

/** Takes a step out and puts it before the one that had the other number then, or last for one more than there are. */
export const withMoved =
  (number: number, before: number): Change<Tour> =>
  (tour) => {
    const to = before > number ? before - 2 : before - 1
    return { ...tour, steps: tour.steps.toSpliced(number - 1, 1).toSpliced(to, 0, tour.steps[number - 1]) }
  }

/** Gives a step other code. The links that were counted in the commit of what it had say so from then on. */
export const withCode =
  (code: TourCode | null): Change<TourStep> =>
  (step) => {
    const before = step.code
    const isSame = !before || (before.file === code?.file && before.commit === code.commit && before.side === code.side)
    return { ...step, code, text: isSame ? step.text : pinnedLinks(step.text, before) }
  }
