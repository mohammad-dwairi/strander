import { useSyncExternalStore } from 'react'

import { createListeners } from '@components/listeners'
import type { PageLayout } from './layout'
import { alwaysStays, firstParts, type PartId, partSizes, type PlacedPart } from './parts'

/**
 * The ids of the parts that are off the page, for each workspace, on this Mac. Strander 0.1.0 kept what a person hid in
 * the same way, so that stays off.
 */
const OFF = 'hidden-parts'

/** The parts on it in their order, each as its id and its size. */
const ON = 'page-parts'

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
  const first = firstParts(isHome)
  const isKnown = (id: unknown): id is PartId => first.some((part) => part.id === id)
  const gone = [...new Set(off.filter(isKnown).filter((id) => !alwaysStays(id)))]
  const parts = new Map<PartId, PlacedPart>()
  for (const entry of on) {
    const [id, kept] = Array.isArray(entry) ? (entry as unknown[]) : []
    const size = partSizes.find((size) => size === kept)
    if (isKnown(id) && size && !gone.includes(id)) {
      parts.set(id, { id, size })
    }
  }
  const others = first.filter(({ id }) => !parts.has(id) && !gone.includes(id))
  return { parts: [...parts.values(), ...others], off: gone }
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
export const keepPageLayout = (workspaceId: string, { parts, off }: PageLayout = { parts: [], off: [] }) => {
  keep(
    ON,
    workspaceId,
    parts.map(({ id, size }) => [id, size])
  )
  keep(OFF, workspaceId, off)
  listeners.tell()
}
