import { expect, it } from 'vitest'

import type { Sprint } from '@ipc/types/sprint'
import type { TrackerSummary } from '@ipc/types/tracker-summary'
import { trackerNote } from '../tracker-note'

const summary = (running: Sprint['details'] | null): TrackerSummary => ({
  tracker: {
    ...{ id: 't', revision: 1, key: 'PAY', columns: [], createdAt: '', updatedAt: '' },
    details: { name: 'Payments', usesSprints: running !== null }
  },
  open: 5,
  progress: { tickets: 9, underWay: 2, done: 4 },
  running: running && { id: 's', number: 4, revision: 1, state: 'running', result: null, details: running }
})

it('should say what is left of the sprint that runs, or how much there is to do', () => {
  const days = { first: '2026-12-19', last: '2027-01-01' }
  expect(trackerNote(summary({ goal: '', days }), '2026-12-29')).toBe('Sprint 4, 3 days left')
  expect(trackerNote(summary({ goal: '', days: null }), '2026-12-29')).toBe('Sprint 4, 5 open')
  expect(trackerNote(summary(null), '2026-12-29')).toBe('5 open')
})
