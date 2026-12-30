import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { mockIPC } from '@tauri-apps/api/mocks'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import type { UpdateState } from '@ipc/types/update-state'
import { UpdateDialog } from '../update-dialog'

const found = { version: '0.7.0', notes: '* check for updates', startsEmpty: false }

const waiting: UpdateState = { current: '0.6.0', found, stage: { is: 'waiting' } }

const show = (answer: (command: string, args: unknown) => unknown) => {
  mockIPC((command, payload) => answer(command, (payload as { args: unknown }).args))
  const does = { onRestart: vi.fn(), onClose: vi.fn() }
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <UpdateDialog isRestarting={false} {...does} />
    </QueryClientProvider>
  )
  return does
}

const dialog = (name: string) => screen.findByRole('dialog', { name })

const button = (name: string) => screen.getByRole('button', { name })

it('should say that there is nothing newer', async () => {
  show(() => ({ ...waiting, found: null }))

  expect((await dialog('Strander is up to date')).textContent).toContain('Version 0.6.0 is the newest one.')
})

it('should install the version that the person read about, and restart only when they say so', async () => {
  let finish = () => {}
  let stage: UpdateState['stage'] = waiting.stage
  const asked: unknown[] = []
  const { onRestart } = show((command, args) => {
    if (command === 'install_update') {
      asked.push(args)
      stage = { is: 'downloading', percent: 40 }
      return new Promise((resolve) => {
        finish = () => {
          stage = { is: 'installed' }
          resolve({ ...waiting, stage })
        }
      })
    }
    return { ...waiting, stage }
  })
  expect((await dialog('Strander 0.7.0 is available')).textContent).toContain('check for updates')
  expect(screen.queryByRole('alert')).toBe(null)

  await userEvent.click(button('Update'))
  await dialog('Updating to Strander 0.7.0')
  expect(await screen.findByText('40 %')).toBeTruthy()
  finish()
  await dialog('Strander 0.7.0 is installed')

  expect(asked).toEqual([{ version: '0.7.0' }])
  expect(onRestart).not.toHaveBeenCalled()
  await userEvent.click(button('Restart now'))
  expect(onRestart).toHaveBeenCalledOnce()
})

it('should warn before a version that starts empty is installed', async () => {
  show(() => ({ ...waiting, found: { ...found, startsEmpty: true } }))

  expect((await screen.findByRole('alert')).textContent).toContain('This version starts empty')
})

it('should offer the version again when it could not be installed', async () => {
  show((command) => {
    if (command === 'install_update') {
      throw { kind: 'user', code: 'update.refused', message: '' }
    }
    return waiting
  })
  await dialog('Strander 0.7.0 is available')

  await userEvent.click(button('Update'))

  expect((await screen.findByRole('alert')).textContent).toContain('nothing was installed')
  expect(button('Update')).toBeTruthy()
})

it('should try again when GitHub does not answer', async () => {
  let isThere = false
  show(() => {
    if (!isThere) {
      throw { kind: 'user', code: 'update.unreachable', message: '' }
    }
    return { ...waiting, found: null }
  })
  expect((await screen.findByRole('alert')).textContent).toContain('Check your connection')

  isThere = true
  await userEvent.click(button('Try again'))

  await dialog('Strander is up to date')
})
