import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { drawSequence } from '@components/diagram-text/sequence/draw-sequence'
import { linesIn, widthOf } from '@components/diagram-text/text-size'
import { Markdown } from '@components/markdown/markdown'

const talk = `sequenceDiagram
  actor A as Ada
  participant B as Bob
  A->>+B: Hello
  loop Every day
    B->>B: Think
    B-->>-A: A rather long answer that needs more room than the two names have
  end
  Note over A,B: They are friends
  C-xA: Go away`

describe('a sequence', () => {
  it('should have who takes part from left to right, and what happens downwards', () => {
    const { participants, messages, frames, notes, active, width, height } = drawSequence(talk)

    expect(participants.map(({ lines }) => lines[0])).toEqual(['Ada', 'Bob', 'C'])
    const xs = participants.map(({ x }) => x)
    expect(xs).toEqual(xs.toSorted((a, b) => a - b))
    const ys = messages.map(({ y }) => y)
    expect(ys).toEqual(ys.toSorted((a, b) => a - b))
    expect(messages.map(({ isLoop }) => isLoop)).toEqual([false, true, false, false])
    expect(frames).toMatchObject([{ kind: 'loop', text: 'Every day' }])
    expect(frames[0].y).toBeLessThan(messages[1].y)
    expect(frames[0].y + frames[0].height).toBeGreaterThan(messages[2].y)
    expect(notes).toHaveLength(1)
    expect(active).toHaveLength(1)
    expect(width).toBeGreaterThan(Math.max(...xs))
    expect(height).toBeGreaterThan(Math.max(...ys))
  })

  it('should have room for the words between two', () => {
    const { participants, messages } = drawSequence(talk)
    const widest = Math.max(...messages[2].lines.map(widthOf))

    expect(messages[2].lines.length).toBeGreaterThan(1)
    expect(participants[1].x - participants[0].x).toBeGreaterThan(widest)
  })

  it.each([
    ['sequenceDiagram\n  A->>B: Hi\n  end', /^Line 3: “end” closes nothing/],
    ['sequenceDiagram\n  loop\n  A->>B: Hi', /“end” is missing once/],
    ['sequenceDiagram\n  What now', /^Line 2: “What now” is no message/],
    ['sequenceDiagram', /nothing in this diagram/]
  ])('should say which line is wrong: %#', (text, message) => {
    expect(() => drawSequence(text)).toThrow(message)
  })
})

describe('a sequence in a text', () => {
  it('should be drawn in the place of its code', async () => {
    render(<Markdown text={`\`\`\`mermaid\n${talk}\n\`\`\``} level={2} />)

    expect(await screen.findByRole('img', { name: 'Sequence of Ada, Bob, C' })).toBeDefined()
    expect(screen.queryByText(/participant/)).toBeNull()
  })

  it('should be shown as it was written when it cannot be read', async () => {
    render(<Markdown text={'```mermaid\nsequenceDiagram\n  What now\n```'} level={2} />)

    expect(await screen.findByText(/^Line 2: “What now”/)).toBeDefined()
    expect(screen.getByText(/sequenceDiagram/)).toBeDefined()
  })

  it('should draw what tries to act as words', async () => {
    render(
      <Markdown
        text={
          '```mermaid\nsequenceDiagram\n  participant A as <img src=x onerror=alert(1)>\n  A->>A: <script>alert(1)</script>\n```'
        }
        level={2}
      />
    )
    const drawing = await screen.findByRole('img')

    expect(drawing.textContent).toContain('<script>alert(1)</script>')
    expect(drawing.querySelector('img, script')).toBeNull()
  })
})

describe('a text that wraps', () => {
  it('should break between words, and a word that is wider than a line', () => {
    expect(linesIn('one two', 30)).toEqual(['one', 'two'])
    const lines = linesIn('a'.repeat(100), 200)
    expect(lines.join('')).toBe('a'.repeat(100))
    expect(Math.max(...lines.map(widthOf))).toBeLessThanOrEqual(200)
  })

  it('should break a very long word soon', () => {
    const start = performance.now()
    linesIn('a'.repeat(100_000), 200)

    expect(performance.now() - start).toBeLessThan(1_000)
  })
})
