/** Everything that a person can arrange on the page of a workspace, and what it is called there. */
export const partNames = {
  begin: 'Begin with',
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
  begin: 'What to do first, one press each.',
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

/** How much room a part has: a third of a row, half of it, or all. */
export type PartSize = 'small' | 'medium' | 'large'

export interface PlacedPart {
  readonly id: PartId
  readonly size: PartSize
}

/** The parts that stand beside each other, from the left. */
export type Row = readonly PartId[]

/** The most parts of a row, because a fourth would leave none of them enough room. */
export const MOST_IN_ROW = 3

/** What Home is for. It can be moved there and not taken away. */
export const alwaysStays = (id: PartId): boolean => id === 'reminders' || id === 'workspaces'

const ofHome: readonly Row[] = [
  ['begin'],
  ['reminders', 'workspaces'],
  ['continue'],
  ['activity', 'pins'],
  ['projects']
]

const ofWorkspace: readonly Row[] = [['projects'], ['needs', 'continue'], ['finished', 'sprints'], ['activity', 'pins']]

/** Where everybody starts: all that the page can have, in its rows there. */
export const firstRows = (isHome: boolean) => (isHome ? ofHome : ofWorkspace)
