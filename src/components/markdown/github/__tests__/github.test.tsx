import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { hostileSamples } from '../../__tests__/hostile'
import { Markdown } from '../../markdown'

const draw = (text: string) => render(<Markdown text={text} level={3} from="github" />).container

/** What is drawn, with the names of its elements and no more. */
const shapeOf = (node: Node): string =>
  node instanceof Element
    ? node instanceof SVGElement
      ? ''
      : `<${node.localName}>${[...node.childNodes].map(shapeOf).join('')}</${node.localName}>`
    : (node.textContent ?? '')

const shape = (text: string) => [...draw(text).firstElementChild!.childNodes].map(shapeOf).join('').trim()

const act = 'window.hostile = true'

describe('a text of GitHub', () => {
  it.each([
    ...hostileSamples,
    { name: 'a handler in a tag that is drawn', text: `<b onclick="${act}" onmouseover='${act}'>Read</b>` },
    {
      name: 'a style in a tag that is drawn',
      text: '<div style="position:fixed" class="foreign" id="root">Over</div>'
    },
    { name: 'a tag in a name that is cut', text: `<scr<script>ipt>${act}</scr</script>ipt>` },
    { name: 'a tag that comes of a sign with a name', text: `&lt;img src=x onerror=${act}&gt;<b>&lt;script&gt;</b>` },
    { name: 'a handler after a slash', text: `<img/src="x"/onerror="${act}">` },
    { name: 'a tag that never ends', text: `<img src="x" onerror="${act}"` },
    {
      name: 'a sign of ours',
      text: '<div data-note="tip" data-answer="given" data-look="x" data-words="{">Read</div>'
    },
    { name: 'a prototype in the name of a tag', text: '<constructor>a</constructor><toString>b</toString>' },
    { name: 'a javascript: image', text: `<img src="javascript:${act}">` },
    { name: 'a field and a button', text: '<input type="password"><button>Go</button><textarea>a</textarea>' },
    { name: 'a drawing in a table', text: `<table><tr><td><svg><style>*{}</style></svg></td></tr></table>` },
    { name: 'a base for each address', text: '<base href="https://web.invalid/"><link rel="stylesheet" href="/a">' }
  ])('should draw $name as nothing that acts', ({ text }) => {
    const drawn = draw(text)

    expect(
      drawn.querySelectorAll(
        'a, script, style, img, svg:not([data-diagram] > *, [data-answer] > span > *, summary > span > *), iframe, form, button, input, textarea, meta, base, link, [style]:not([data-look] *, [data-diagram] > *), .foreign, [id]'
      )
    ).toHaveLength(0)
    const names = [...drawn.querySelectorAll('*')].flatMap((one) => one.getAttributeNames())
    expect(names.filter((name) => name.startsWith('on'))).toEqual([])
    expect('hostile' in window).toBe(false)
  })

  it('should take no sign of ours from a tag', () => {
    expect(
      draw('<div data-answer="given" data-note="tip">Read</div>').querySelector('[data-answer], [data-note]')
    ).toBeNull()
  })

  it.each([
    [
      'tags in a line',
      'A <b>bold</b> <kbd>⌘K</kbd> <sub>2</sub>',
      '<p>A <strong>bold</strong> <kbd>⌘K</kbd> <sub>2</sub></p>'
    ],
    [
      'Markdown between two tags',
      '<div align="center">\n\n**Yes**\n\n</div>',
      '<div>\n<p><strong>Yes</strong></p>\n</div>'
    ],
    [
      'a table without a part',
      '<table><tr><td>a<td>b<tr><td>c</table>',
      '<div><table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></tbody></table></div>'
    ],
    ['tags that are not closed', '<ul><li>a<li><i>b</ul>c', '<ul><li>a</li><li><em>b</em></li></ul><p>c</p>'],
    ['an end without a start', 'a</b></div>', '<p>a</p>'],
    ['words between blocks', '<ul><li>x</ul><sub>a</sub>', '<ul><li>x</li></ul><p><sub>a</sub></p>'],
    ['the size of a heading', '<h1>One</h1>', '<h3>One</h3>'],
    [
      'signs with a name',
      '<b>a &amp; b &#60;c&#x3e; &nope;</b>',
      '<p><strong>a &amp; b <c> &nope;</strong></p>'.replace('&amp;', '&')
    ],
    ['hidden remarks', 'a <!-- not this --> b\n\n<!-- nor\n\nthis -->', '<p>a  b</p>'],
    ['a tag that GitHub does not allow', 'A `x` of Vec<String>', '<p>A <code>x</code> of Vec<String></p>'],
    ['the words of code', '`<b>` @lina', '<p><code><b></code> <span>@lina</span></p>'],
    ['blocks in a paragraph', '<p>a<ul><li>b</ul></p>', '<div>a<ul><li>b</li></ul></div>']
  ])('should draw %s as elements of ours', (_, text, expected) => {
    expect(shape(text)).toBe(expected)
  })

  it('should fold what is in details, with what it says of itself', () => {
    const drawn = draw(
      '<details><summary>How I <b>measured</b></summary>\n400 people\n\n- at once\n\n</details>\n\n<details open>more</details>'
    )

    const [first, second] = drawn.querySelectorAll('details')
    expect([first.open, second.open]).toEqual([false, true])
    expect(first.querySelector('summary')!.textContent).toBe('How I measured')
    expect(first.querySelector(':scope > div')!.textContent).toMatch(/400 people\s+at once/)
    expect(second.querySelector('summary')!.textContent).toBe('Details')
  })

  it('should mark whom and what it names, but not in code, links and addresses', () => {
    const drawn = draw('Tell @lina and @acme/web, see #48.\n\n`@code` a@b.example [#7](https://web.invalid) x#1 @-a')

    expect([...drawn.querySelectorAll('[data-named]')].map((one) => one.textContent)).toEqual([
      '@lina',
      '@acme/web',
      '#48'
    ])
  })

  it('should show one that nests too deep as it was written', () => {
    const text = '<div>'.repeat(300)

    expect(draw(text).querySelector('pre')!.textContent).toBe(text)
  })

  it('should read one that is long in a moment', () => {
    for (const part of ['<a ', '<a b="', '<!--', '&amp', '<b>', '@a-', '<a b=c ']) {
      const started = performance.now()
      draw(part.repeat(600))
      expect(performance.now() - started).toBeLessThan(1000)
    }
  })
})

it('should leave the HTML of any other text as it was written', () => {
  render(<Markdown text="<b>bold</b>" level={2} />)

  screen.getByText('<b>bold</b>')
})
