import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { NotOpened } from '../not-opened'

it('should tell what a newer Strander saved from what is damaged and from another failure, each with one button', async () => {
  const onRetry = vi.fn()
  const show = (code: string) => {
    const { unmount } = render(<NotOpened error={{ kind: 'internal', code, message: '' }} onRetry={onRetry} />)
    const said = [screen.getByRole('heading').textContent, screen.getByRole('alert').querySelector('p')!.textContent]
    expect(screen.getAllByRole('button')).toHaveLength(1)
    unmount()
    return said.join(' ')
  }

  expect(show('records.newer-version')).toMatch(/^Update Strander.*as you left them\.$/)
  expect(show('records.damaged')).toMatch(/could not be opened.*damaged or missing/)
  expect(show('app.internal')).not.toContain('damaged')

  render(<NotOpened error={{ kind: 'internal', code: 'records.damaged', message: '' }} onRetry={onRetry} />)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(onRetry).toHaveBeenCalledOnce()
})
