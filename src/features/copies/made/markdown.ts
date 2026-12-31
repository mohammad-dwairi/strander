import type { Root } from 'hast'

import { ownLinksIn } from '@components/markdown'

const plain = (text = '') =>
  text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\`*_[\]<]/g, '\\$&')

const words = (element?: Element | null) => plain(element?.textContent ?? '')

/** A block of code with a fence that is longer than any in it. */
const fenced = (text: string) => {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}\n${text}\n${fence}`
}

/** What the window drew of a text, in Markdown: its blocks, without the looks of single words. */
const blocksOf = (element: Element): string[] =>
  [...element.children].flatMap((child) => {
    switch (child.tagName) {
      case 'H2':
      case 'H3':
        return `### ${words(child)}`
      case 'P':
      case 'BLOCKQUOTE':
        return words(child)
      case 'PRE':
        return fenced(child.textContent)
      case 'UL':
      case 'OL':
        return [...child.children].map((row) => `- ${words(row)}`).join('\n')
      case 'TABLE':
        return [...child.querySelectorAll('tr')].map((row) => `- ${[...row.children].map(words).join(', ')}`).join('\n')
      case 'FIGURE':
        return (child as HTMLElement).dataset
          .words!.split('\n')
          .map((line) => `- ${plain(line)}`)
          .join('\n')
      default:
        return blocksOf(child)
    }
  })

/** What a live part shows, in Markdown, as `drawn` has it. */
const partIn = (drawn: Element, date: string) => {
  const part = drawn.querySelector('section')
  if (!part) {
    return ''
  }
  const kind = part.dataset.knot
  const [, ...body] = part.children
  const rest = body.filter(({ tagName }) => tagName === 'P').map(words)
  const says = () => {
    switch (kind) {
      case 'kind-tracker':
        return [
          [...part.querySelectorAll('li')]
            .map((row) => {
              const [key, title, state] = [...row.children].map(words)
              return `- ${key} ${title} (${state})`
            })
            .join('\n'),
          ...rest
        ]
      case 'kind-code':
        return [fenced([...part.querySelectorAll('.cm-line')].map((line) => line.textContent).join('\n')), ...rest]
      case 'kind-canvas':
        return [[...part.querySelectorAll('svg p')].map((card) => `- ${words(card)}`).join('\n')]
      case 'kind-page':
        return ['This is a page with a layout of its own, which Markdown cannot show.']
      default:
        return body.flatMap((one) => (one.tagName === 'P' ? words(one) : blocksOf(one)))
    }
  }
  return [`**${plain(part.getAttribute('aria-label') ?? '')}**, as of ${date}`, ...says()]
    .filter(Boolean)
    .join('\n\n')
    .replace(/^/gm, '> ')
    .replace(/[ ]+$/gm, '')
}

/**
 * A document as Markdown for others. What it shows of Strander is written out, as `drawn` has it by the address of each link,
 * and a link that only Strander can follow is its words.
 */
export const markdownCopy = (
  title: string,
  text: string,
  tree: Root,
  drawn: (href: string) => Element | null | undefined,
  date: string
) => {
  const { alone, others, addresses } = ownLinksIn(tree)
  const changes = [
    ...alone.map(({ href, from, to }) => {
      const part = drawn(href)
      const by = part ? partIn(part, date) : ''
      // One that is left out leaves no hole.
      return { from: by ? from : text.slice(0, from).trimEnd().length, to, by }
    }),
    ...others.map(({ words, from, to }) => {
      const by = plain(words)
      return { from: by ? from : text.slice(0, from).replace(/ +$/, '').length, to, by }
    }),
    ...addresses.map((place) => ({ ...place, by: '' }))
  ].toSorted((one, other) => other.from - one.from)
  const written = changes.reduce((text, { from, to, by }) => {
    // In a step of a walkthrough every line stands as far in as the first one.
    const inset = ' '.repeat(from - text.lastIndexOf('\n', from - 1) - 1)
    const lines = by.replace(/\n(?=.)/g, `\n${inset}`)
    return text.slice(0, from) + lines + text.slice(to)
  }, text)
  return `# ${plain(title)}\n\n${written.trim()}\n`
}
