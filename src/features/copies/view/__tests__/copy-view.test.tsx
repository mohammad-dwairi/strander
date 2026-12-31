import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { CopyView } from '../copy-view'

it('should say that there can be no copy of a text that is too much to read', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CopyView title="Raft" text={'>'.repeat(200)} onClose={() => {}} />
    </QueryClientProvider>
  )

  expect(screen.getByRole('alert').textContent).toContain('No copy can be made of this document')
  expect(screen.getByRole('button', { name: 'Save web page' })).toHaveProperty('disabled', true)
})
