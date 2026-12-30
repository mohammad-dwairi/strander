import { cleanup, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Markdown } from '../markdown'
import { hostileSamples } from './hostile'

const draw = (text: string, level: 2 | 3 = 2) => render(<Markdown text={text} level={level} />).container

describe('Markdown', () => {
  it.each(hostileSamples)('should draw $name as nothing that acts', ({ text, words }) => {
    const drawn = draw(text)

    expect(drawn.textContent.trim()).toBe(words)
    expect(
      drawn.querySelectorAll(
        'a, script, style, img, svg:not([data-diagram] > *, [data-answer] > span > *), iframe, form, button, meta, [style]:not([data-look] *, [data-diagram] > *), .foreign'
      )
    ).toHaveLength(0)
    expect('hostile' in window).toBe(false)
  })

  it('should give every text the same two sizes of headings', () => {
    const text = '# One\n\n## Two\n\n### Three\n\n###### Six'
    const tags = (of: HTMLElement) => [...of.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => h.tagName)

    expect(tags(draw(text))).toEqual(['H2', 'H2', 'H3', 'H3'])
    cleanup()
    expect(tags(draw(text, 3))).toEqual(['H3', 'H3', 'H3', 'H3'])
  })

  it('should say where a link leads, once', () => {
    const text = '[Raft](https://raft.github.io/) and https://web.invalid and <https://web.invalid/a>'

    expect(draw(text).textContent).toBe(
      'Raft (https://raft.github.io/) and https://web.invalid and https://web.invalid/a'
    )
  })

  it('should show a task as done or not, and nothing to press', () => {
    draw('- [x] Write it\n- [ ] Read it')

    expect(screen.getByRole('img', { name: 'Done' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Not done' })).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('should show a text that is too much to draw as it was written, and draw the next one', () => {
    const { container, rerender } = render(<Markdown text={'>'.repeat(200)} level={2} />)
    expect(container.querySelector('pre')!.textContent).toBe('>'.repeat(200))

    rerender(<Markdown text="**fine**" level={2} />)

    expect(container.querySelector('strong')!.textContent).toBe('fine')
  })
})

it('should give the words of a code their colours, and change none of them', async () => {
  const code = 'const total = 5\n\ntotal'
  render(<Markdown text={`\`\`\`ts\n${code}\n\`\`\``} level={2} />)

  expect(await screen.findByText('const')).toHaveProperty('className', expect.stringContaining('keyword'))
  expect(document.querySelector('pre')!.textContent.trim()).toBe(code)
})

it('should show a sign beside a question that nobody answered, and none beside an answer', () => {
  const signsIn = (text: string) => draw(text).querySelectorAll('[data-answer] > span > svg').length

  expect(signsIn('<!-- answer -->\n> **Which shop?**')).toBe(1)
  cleanup()
  expect(signsIn('<!-- answer -->\n> **Which shop?**\n>\n> The first.')).toBe(0)
})
