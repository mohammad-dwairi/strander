import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { ColumnName } from '../column-name'

it('should end with Return, but not with the one that ends a word of an input method', () => {
  const onEnd = vi.fn()
  render(<ColumnName name="Doing" isFirst onRename={vi.fn()} onEnd={onEnd} />)
  const field = screen.getByRole('textbox')

  fireEvent.keyDown(field, { key: 'Enter', isComposing: true })
  expect(onEnd).not.toHaveBeenCalled()

  fireEvent.keyDown(field, { key: 'Enter' })
  expect(onEnd).toHaveBeenCalledOnce()
})
