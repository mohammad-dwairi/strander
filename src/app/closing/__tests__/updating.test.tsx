import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { Updating, type UpdatingProps } from '../updating'

const nothing = {
  all: () => new Map(),
  saveAll: vi.fn(),
  subscribe: () => () => {},
  leave: vi.fn(),
  comments: () => new Map()
}

const show = (running: unknown[]) => {
  const called: string[] = []
  mockIPC((command) => {
    called.push(command)
    if (command === 'list_running_programs') {
      return running
    }
    const found = { version: '0.7.0', notes: '', startsEmpty: false }
    return command === 'check_update' ? { current: '0.6.0', found, stage: { is: 'installed' } } : null
  })
  const props = {
    writings: nothing,
    codeFiles: nothing,
    ticketWritings: nothing,
    instructionWritings: nothing,
    questionDrafts: { lost: () => [] },
    terminals: { state: () => ({ list: [{ id: 'one', name: 'Local' }] }) },
    onClose: vi.fn()
  } as unknown as UpdatingProps
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Updating {...props} />
    </QueryClientProvider>
  )
  return called
}

const restartNow = async () => userEvent.click(await screen.findByRole('button', { name: 'Restart now' }))

it('should save and restart at once when nothing would be lost', async () => {
  const called = show([])

  await restartNow()

  await waitFor(() => expect(called).toContain('restart_app'))
  expect(nothing.saveAll).toHaveBeenCalled()
})

it('should ask first when programs run, also those of other windows', async () => {
  const called = show([
    { id: 'one', program: 'claude', folder: null, window: null },
    { id: 'two', program: 'node', folder: 'shop', window: 'Acme' }
  ])

  await restartNow()

  const asked = await screen.findByRole('alertdialog', { name: 'Restart Strander?' })
  expect(asked.textContent).toContain('claudeLocal')
  expect(asked.textContent).toContain('nodeAcme')
  expect(called).not.toContain('restart_app')

  await userEvent.click(screen.getByRole('button', { name: 'Restart' }))
  await waitFor(() => expect(called).toContain('restart_app'))
})
