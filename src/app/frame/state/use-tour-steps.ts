import { useState } from 'react'

/** The step that each tour of this window is at, so that it waits there while the person is elsewhere. */
export const useTourSteps = () => {
  const [steps, setSteps] = useState<Readonly<Record<string, number | undefined>>>({})
  return {
    /** The number of the step, from 1, and 0 for the full picture. */
    at: (id: string) => steps[id] ?? 0,
    goTo: (id: string, step: number) => setSteps((before) => ({ ...before, [id]: step }))
  }
}
