import { mockIPC } from '@tauri-apps/api/mocks'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '@app/start/app'
import type { Commands } from '@ipc/commands'
import type { Item } from '@ipc/types/item'
import type { Version } from '@ipc/types/version'

const dates = { createdAt: '2026-12-01T08:00:00Z', updatedAt: '2026-12-01T08:00:00Z' }

const workspace = { id: 'w1', name: 'Acme', revision: 1, isPersonal: true, ...dates }

const project = {
  ...{ id: 'p1', workspaceId: workspace.id, revision: 1, colour: 'teal', ...dates },
  details: { name: 'Checkout', description: '' }
}

interface Kept extends Version {
  readonly text: string
}

const version = (number: number, text: string, more: Partial<Kept> = {}): Kept => ({
  ...{ number, text, app: null, origin: { how: 'saved' }, name: null, isNew: false },
  at: new Date(2026, 11, 10, 8, number).toISOString(),
  ...more
})

const first = 'The price takes four seconds.\n\nThe bank stays as it is.'

const second = 'The price takes two seconds.\n\nThe bank stays as it is.\n\nThe receipt goes into a queue.'

/** What the core holds, and what reached it. */
let item: Item

let versions: Kept[]

let calls: string[]

const textOf = ({ details }: Item) => (details.content.kind === 'document' ? details.content.text : '')

const say = (text: string) => {
  item = {
    ...item,
    revision: item.revision + 1,
    details: { ...item.details, content: { kind: 'document', text, screens: 'headings' } }
  }
  return item
}

const checkRevision = (revision: number) => {
  if (revision !== item.revision) {
    throw { kind: 'user', code: 'item.changed', message: '' }
  }
}

const answer = (command: string, args: never): unknown => {
  const of = <Name extends keyof Commands>() => args as unknown as Commands[Name]['args']
  switch (command) {
    case 'list_items': {
      const { id, folderId, place, revision, updatedAt, details } = item
      const hasNewVersion = versions.some(({ isNew }) => isNew)
      const summary = { id, folderId, place, revision, updatedAt, title: details.title, kind: 'document' }
      return of<'list_items'>().projectId ? [{ ...summary, linked: [], hasNewVersion, hasNewAnswer: false }] : []
    }
    case 'read_item':
      return item
    case 'change_item': {
      const { revision, details } = of<'change_item'>()
      checkRevision(revision)
      return say(details.content.kind === 'document' ? details.content.text : '')
    }
    case 'list_versions':
      return { versions: versions.toReversed(), isTypedSince: versions.at(-1)?.text !== textOf(item) }
    case 'read_version': {
      const { number } = of<'read_version'>()
      return { number, text: versions[number - 1].text }
    }
    case 'save_version': {
      const { revision, name } = of<'save_version'>()
      checkRevision(revision)
      versions = [...versions, version(versions.length + 1, textOf(item), { name })]
      return null
    }
    case 'go_back_to_version': {
      const { revision, number } = of<'go_back_to_version'>()
      checkRevision(revision)
      const { text } = versions[number - 1]
      versions = [
        ...versions.map((version) => ({ ...version, isNew: false })),
        version(versions.length + 1, text, { origin: { how: 'back', to: number } })
      ]
      return say(text)
    }
    case 'note_versions_seen':
      versions = versions.map((version) => ({ ...version, isNew: false }))
      return null
    case 'list_workspaces':
      return [workspace]
    case 'list_projects':
      return [project]
    case 'read_last_saved':
      return { at: null }
    default:
      return command.startsWith('list_') ? [] : undefined
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10, 9), toFake: ['Date'] })
  localStorage.clear()
  calls = []
  versions = [
    version(1, first, { name: 'Sent to the team' }),
    version(2, second, { app: 'Claude Code', origin: { how: 'written' }, name: 'Shorter, with a queue', isNew: true })
  ]
  item = {
    ...{ id: 'd1', workspaceId: workspace.id, projectId: project.id, folderId: null, place: 0, revision: 4, ...dates },
    details: { title: 'Checkout speed', content: { kind: 'document', text: second, screens: 'headings' } }
  } as unknown as Item
  mockIPC(
    (command, args) => {
      calls.push(command)
      return answer(command, (args as { readonly args: unknown }).args as never)
    },
    { shouldMockEvents: true }
  )
})

afterEach(() => {
  vi.useRealTimers()
})

const openDocument = async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('option', { name: /Checkout/ }))
  await user.click((await screen.findAllByText('Checkout speed')).find((one) => one.closest('[role=row]'))!)
  await screen.findByRole('textbox', { name: 'Text' })
  return user
}

const showVersions = async () => {
  const user = await openDocument()
  await user.click(screen.getByRole('button', { name: /^Comments and versions/ }))
  const panel = within(await screen.findByRole('region', { name: 'Comments and versions' }))
  await user.click(panel.getByRole('radio', { name: /^Versions/ }))
  return { user, panel }
}

const marks = (kind: 'ins' | 'del') => [...document.querySelectorAll(kind)].map(({ textContent }) => textContent)

describe('Versions of a document', () => {
  it('should say what an app changed until the person looked at it', async () => {
    const user = await openDocument()
    expect(screen.getByRole('img', { name: 'New version' })).toBeTruthy()
    const line = await screen.findByText('Version 2')
    await waitFor(() => expect(line.parentElement?.textContent).toBe('Version 2 by Claude Code, 2 changes'))

    await user.click(screen.getByRole('button', { name: 'See changes' }))
    await waitFor(() => expect(marks('del')).toEqual(['four']))
    expect(marks('ins')).toEqual(['two', 'The receipt goes into a queue.'])
    expect(screen.queryByRole('textbox', { name: 'Text' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Close the version' }))
    expect(screen.getByRole('textbox', { name: 'Text' })).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('img', { name: 'New version' })).toBeNull())
    expect(screen.queryByRole('button', { name: 'See changes' })).toBeNull()
  })

  it('should go back to an earlier version as another one', async () => {
    const { user, panel } = await showVersions()

    await user.click(await screen.findByRole('button', { name: 'Back to version 1' }))

    expect((await panel.findAllByRole('listitem'))[0].textContent).toBe('Version 3Back to version 1You, today at 08:03')
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Text' }).textContent).toContain('The price takes four seconds.')
    )
  })

  it('should save what is typed as a version, with the last word of it', async () => {
    const { user, panel } = await showVersions()
    await panel.findByText('Shorter, with a queue')
    expect(panel.queryByRole('button', { name: 'Save version' })).toBeNull()

    act(() => screen.getByRole('textbox', { name: 'Text' }).focus())
    await user.keyboard('More. ')
    await user.type(await panel.findByRole('textbox', { name: /^Name/ }), 'For the sale')
    await user.click(panel.getByRole('button', { name: 'Save version' }))

    expect(await panel.findByText('For the sale')).toBeTruthy()
    expect(versions[2].text).toContain('More.')
    await waitFor(() => expect(panel.queryByRole('button', { name: 'Save version' })).toBeNull())
  })

  it('should compare any two versions, in the text and side by side', async () => {
    const { user, panel } = await showVersions()
    await user.click(await panel.findByRole('button', { name: /^Version 1/ }))
    await screen.findByRole('article', { name: 'Version 1 of Checkout speed' })
    expect(marks('ins')).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Compare' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Version 2' }))
    await waitFor(() => expect(marks('ins')).toEqual(['two', 'The receipt goes into a queue.']))

    await user.click(screen.getByRole('radio', { name: 'Side by side' }))
    const table = await screen.findByRole('table', { name: 'Version 1 and Version 2' })
    const cells = within(table)
      .getAllByRole('cell')
      .map(({ textContent }) => textContent)
    expect(cells).toEqual([
      ...['The price takes four seconds.', 'The price takes two seconds.'],
      ...['The bank stays as it is.', 'The bank stays as it is.'],
      ...['', 'The receipt goes into a queue.']
    ])
  })

  it('should read nothing of versions in a document without news while the panel is hidden', async () => {
    versions = [versions[0]]
    await openDocument()

    expect(calls).not.toContain('list_versions')
  })

  it('should be usable with assistive technology', async () => {
    const { user } = await showVersions()
    await user.click(await screen.findByRole('button', { name: 'See changes' }))
    await waitFor(() => expect(marks('del')).toEqual(['four']))

    const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })

    expect(violations).toEqual([])
  })
})
