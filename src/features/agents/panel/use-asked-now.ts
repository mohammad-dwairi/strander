import { useEffect, useState } from 'react'

import type { Agent } from '@ipc/types/agent'

/** How long the name of an app stands beside the icon, in milliseconds. */
const SHOWN = 4000

/** What the apps ask, by the ids of the questions. */
const questionsOf = (agents: readonly Agent[]) =>
  agents.flatMap(({ app, status }) => (status.is === 'asking' ? [{ app, id: status.question.id }] : []))

/** The app that has just asked something, for a few seconds and once for each question. */
export const useAskedNow = (agents: readonly Agent[]) => {
  const open = questionsOf(agents)
  // What is open when the window comes is told by the number at the icon.
  const [known, setKnown] = useState<ReadonlySet<string>>(() => new Set(open.map(({ id }) => id)))
  const [shown, setShown] = useState<(typeof open)[number]>()
  const news = open.find(({ id }) => !known.has(id))
  if (news) {
    setKnown(new Set([...known, ...open.map(({ id }) => id)]))
    setShown(news)
  }
  const shownId = shown?.id
  useEffect(() => {
    if (shownId === undefined) {
      return
    }
    const end = setTimeout(() => setShown(undefined), SHOWN)
    return () => clearTimeout(end)
  }, [shownId])
  // It goes at once when the person was faster.
  return open.some(({ id }) => id === shownId) ? shown?.app : undefined
}
