import { useSyncExternalStore } from 'react'

import { createListeners } from '@components/listeners'

/** What the page of a workspace can go without, in its order there. */
export const workspaceParts = [
  { id: 'projects', name: 'Projects' },
  { id: 'needs', name: 'Needs you' },
  { id: 'activity', name: 'Activity' },
  { id: 'finished', name: 'Tickets finished' },
  { id: 'sprints', name: 'Sprint progress' },
  { id: 'continue', name: 'Continue' }
] as const

export type PartId = (typeof workspaceParts)[number]['id']

/** The same for Home, whose reminders and workspaces always stay. */
export const homeParts = workspaceParts.filter(({ id }) => ['activity', 'continue', 'projects'].includes(id))

/** The ids of the hidden ones, for each workspace, on this Mac. */
const KEY = 'hidden-parts'

type Hidden = Readonly<Record<string, readonly string[]>>

const listeners = createListeners()

const textOf = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

const read = (text: string): Hidden => {
  try {
    const kept: unknown = JSON.parse(text || '{}')
    const entries = Object.entries(kept ?? {}).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]))
    return Object.fromEntries(entries)
  } catch {
    return {}
  }
}

const subscribe = (listener: () => void) => {
  const end = listeners.subscribe(listener)
  // Another window hid something.
  window.addEventListener('storage', listener)
  return () => {
    end()
    window.removeEventListener('storage', listener)
  }
}

/** What the person hid on the page of a workspace. */
export const useHiddenParts = (workspaceId: string): ReadonlySet<string> => {
  const text = useSyncExternalStore(subscribe, textOf)
  return new Set(read(text)[workspaceId])
}

/** Hides a part of that page, or shows it again. */
export const togglePart = (workspaceId: string, part: PartId) => {
  const { [workspaceId]: hidden = [], ...others } = read(textOf())
  const next = hidden.includes(part) ? hidden.filter((id) => id !== part) : [...hidden, part]
  try {
    localStorage.setItem(KEY, JSON.stringify(next.length > 0 ? { ...others, [workspaceId]: next } : others))
  } catch {
    // Storage that is refused or full keeps the page as it is.
  }
  listeners.tell()
}
