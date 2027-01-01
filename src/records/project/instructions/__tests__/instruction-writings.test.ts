import { beforeEach, expect, it, vi } from 'vitest'

import type { Project } from '@ipc/types/project'
import type { ProjectChange } from '@ipc/types/project-change'
import { createInstructionWritings } from '../instruction-writings'

let core: Project

let saved: ProjectChange[]

let writings: ReturnType<typeof createInstructionWritings>

const writing = () => writings.all().get(core.id)

beforeEach(() => {
  vi.useFakeTimers()
  core = {
    id: 'shop',
    workspaceId: 'acme',
    revision: 1,
    colour: 'blue',
    details: { name: 'Shop', description: 'Sells', instructions: 'Be brief.' },
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z'
  }
  saved = []
  writings = createInstructionWritings({
    read: async () => core,
    save: async (change) => {
      saved.push(change)
      core = { ...core, details: change.details, colour: change.colour, revision: core.revision + 1 }
      return core
    }
  })
  writings.open(core)
})

it('should save with the name and the colour that the project has by now', async () => {
  writings.change('shop', 'Ask first. ')
  core = { ...core, revision: 2, colour: 'red', details: { ...core.details, name: 'Store' } }

  await vi.runAllTimersAsync()

  const details = { name: 'Store', description: 'Sells', instructions: 'Ask first.' }
  expect(saved).toEqual([{ workspaceId: 'acme', id: 'shop', revision: 2, colour: 'red', details }])
  expect(writing()).toMatchObject({ draft: 'Ask first. ', revision: 3, error: undefined })
})

it('should never write over instructions that another window saved, until the person asks for it', async () => {
  writings.change('shop', 'Ask first.')
  core = { ...core, revision: 2, details: { ...core.details, instructions: 'Ask never.' } }

  await vi.runAllTimersAsync()
  expect(saved).toEqual([])
  expect(writing()?.error?.code).toBe('project.changed')

  await writings.retry('shop')
  expect(core.details.instructions).toBe('Ask first.')
  expect(writing()?.error).toBeUndefined()
})
