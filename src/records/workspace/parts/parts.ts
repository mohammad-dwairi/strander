/** Everything that a person can arrange on the page of a workspace, and what it is called there. */
export const partNames = {
  reminders: 'Reminders',
  workspaces: 'Workspaces',
  projects: 'Projects',
  needs: 'Needs you',
  continue: 'Continue',
  activity: 'Activity',
  finished: 'Tickets finished',
  sprints: 'Sprint progress',
  pins: 'Pinned'
} as const

export type PartId = keyof typeof partNames

/** A third of a row, two thirds, and all of it. */
export const partSizes = ['small', 'medium', 'large'] as const

export type PartSize = (typeof partSizes)[number]

export interface PlacedPart {
  readonly id: PartId
  readonly size: PartSize
}

/** What Home is for. It can be moved there and not taken away. */
export const alwaysStays = (id: PartId): boolean => id === 'reminders' || id === 'workspaces'

const placed = (parts: readonly (readonly [PartId, PartSize])[]): readonly PlacedPart[] =>
  parts.map(([id, size]) => ({ id, size }))

const ofHome = placed([
  ['reminders', 'medium'],
  ['workspaces', 'small'],
  ['continue', 'large'],
  ['activity', 'small'],
  ['pins', 'medium'],
  ['projects', 'large']
])

const ofWorkspace = placed([
  ['projects', 'large'],
  ['needs', 'medium'],
  ['continue', 'small'],
  ['activity', 'small'],
  ['finished', 'small'],
  ['sprints', 'small'],
  ['pins', 'large']
])

/** Where everybody starts: all that the page can have, in its order there. */
export const firstParts = (isHome: boolean) => (isHome ? ofHome : ofWorkspace)
