import { useSyncExternalStore } from 'react'

import { createListeners } from '@components/listeners'
import type { PageLayout } from './layout'
import { alwaysStays, firstRows, MOST_IN_ROW, type PartId } from './parts'

/** The ids of the parts that are off the page, for each workspace, on this Mac. */
const OFF = 'hidden-parts'

/** The rows of the page, each as the ids of its parts. */
const ON = 'page-rows'

type Kept = Readonly<Record<string, readonly unknown[]>>

const listeners = createListeners()

const textOf = (key: string) => {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

/** What is kept for each workspace. What is no good counts as nothing. */
const read = (text: string): Kept => {
  try {
    const kept: unknown = JSON.parse(text || '{}')
    const entries = Object.entries(kept ?? {}).filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
    return Object.fromEntries(entries)
  } catch {
    return {}
  }
}

const subscribe = (listener: () => void) => {
  const end = listeners.subscribe(listener)
  // Another window arranged something.
  window.addEventListener('storage', listener)
  return () => {
    end()
    window.removeEventListener('storage', listener)
  }
}

/** Puts together what was kept with what the page can have: a part that it knows nothing of is new, and comes last. */
const layoutOf = (isHome: boolean, on: readonly unknown[] = [], off: readonly unknown[] = []): PageLayout => {
  const first = firstRows(isHome)
  const isKnown = (id: unknown): id is PartId => first.some((row) => row.some((part) => part === id))
  const gone = [...new Set(off.filter(isKnown).filter((id) => !alwaysStays(id)))]
  const placed = new Set<PartId>(gone)
  /** What of a row is not on the page yet, as far as it has room. */
  const rowOf = (row: readonly unknown[]) => {
    const parts = [...new Set(row.filter(isKnown))].filter((id) => !placed.has(id)).slice(0, MOST_IN_ROW)
    parts.forEach((id) => placed.add(id))
    return parts
  }
  const rows = [...on.filter((row) => Array.isArray(row)), ...first].map(rowOf)
  return { rows: rows.filter((row) => row.length > 0), off: gone }
}

/** How the page of a workspace is arranged. */
export const usePageLayout = (workspaceId: string, isHome: boolean): PageLayout => {
  const on = useSyncExternalStore(subscribe, () => textOf(ON))
  const off = useSyncExternalStore(subscribe, () => textOf(OFF))
  return layoutOf(isHome, read(on)[workspaceId], read(off)[workspaceId])
}

const keep = (key: string, workspaceId: string, list: readonly unknown[]) => {
  const others = Object.entries(read(textOf(key))).filter(([id]) => id !== workspaceId)
  const all = list.length > 0 ? [...others, [workspaceId, list]] : others
  try {
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(all)))
  } catch {
    // Storage that is refused or full keeps the page as it is.
  }
}

/** Keeps how the person arranged that page, or without a layout that it is as it was at the start. */
export const keepPageLayout = (workspaceId: string, { rows, off }: PageLayout = { rows: [], off: [] }) => {
  keep(ON, workspaceId, rows)
  keep(OFF, workspaceId, off)
  listeners.tell()
}
