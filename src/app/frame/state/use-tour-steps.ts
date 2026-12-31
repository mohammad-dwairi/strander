import { useState } from 'react'

/** The step that each tour of this window is at, and which ones are written, so that both wait there while the person is elsewhere. */
export const useTourSteps = () => {
  const [steps, setSteps] = useState<Readonly<Record<string, number | undefined>>>({})
  const [written, setWritten] = useState<ReadonlySet<string>>(new Set())
  return {
    /** The number of the step, from 1, and 0 for the full picture. */
    at: (id: string) => steps[id] ?? 0,
    goTo: (id: string, step: number) => setSteps((before) => ({ ...before, [id]: step })),
    isWritten: (id: string) => written.has(id),
    write: (id: string, isWritten: boolean) =>
      setWritten((before) => {
        const after = new Set(before)
        if (isWritten) {
          after.add(id)
        } else {
          after.delete(id)
        }
        return after
      })
  }
}
