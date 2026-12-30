import { render } from '@testing-library/react'
import { expect, it } from 'vitest'

import { Face } from '../face'
import { initialsOf } from '../initials'

it.each([
  ['Checkout speed', 'CS'],
  ['Strander', 'ST'],
  ['  a “quoted” name', 'AQ'],
  ['مشروع جديد', 'مج'],
  ['🚀', '🚀']
])('should mark %s with %s', (name, initials) => {
  expect(initialsOf(name)).toBe(initials)
})

it('should give somebody the same colour each time, and not everybody the same', () => {
  const toneOf = (name: string) => {
    const { container } = render(<Face name={name} tone="other" />)
    return container.firstElementChild!.getAttribute('data-tone')
  }

  expect(toneOf('omar')).toBe(toneOf('Omar'))
  expect(toneOf('omar')).not.toBe(toneOf('lina'))
})
