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

/** What comes to each of them, for who has nothing of it yet. */
export const partWords: Readonly<Record<PartId, string>> = {
  reminders: 'What you have to think of today, and later.',
  workspaces: 'Your workspaces, and what waits in each.',
  projects: 'Your projects, and how far each of them is.',
  needs: 'Questions of AI apps, and tickets whose day has come.',
  continue: 'What was changed last, to go on with it.',
  activity: 'A tile for each day, brighter the more was done.',
  finished: 'How many you and AI apps finish in each week.',
  sprints: 'What is left of the sprints that run.',
  pins: 'What you pin with the right button on an item.'
}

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
  ['finished', 'medium'],
  ['sprints', 'small'],
  ['activity', 'small'],
  ['pins', 'medium']
])

/** Where everybody starts: all that the page can have, in its order there. */
export const firstParts = (isHome: boolean) => (isHome ? ofHome : ofWorkspace)
