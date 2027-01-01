import { expect, it } from 'vitest'

import type { Colour } from '@ipc/types/colour'
import type { Project } from '@ipc/types/project'
import { colours, rarestOf } from '../colours'

const projectsOf = (...all: readonly Colour[]): readonly Project[] =>
  all.map((colour, at) => ({
    id: String(at),
    workspaceId: 'acme',
    revision: 1,
    colour,
    details: { name: 'A project', description: '', instructions: '' },
    createdAt: '2026-12-30T10:00:00Z',
    updatedAt: '2026-12-30T10:00:00Z'
  }))

it('should begin with the first colour', () => {
  expect(rarestOf([])).toBe('blue')
})

it('should take the first colour that no project has', () => {
  expect(rarestOf(projectsOf('blue', 'green', 'teal'))).toBe('gold')
})

it('should take the one that the fewest have, once each has one', () => {
  const each = colours.map(({ id }) => id)
  expect(rarestOf(projectsOf(...each, 'blue', 'teal'))).toBe('green')
})
