/** A text that tries to act, and the words that are left of it. */
interface HostileSample {
  readonly name: string
  readonly text: string
  readonly words: string
}

const someId = '0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f'

const act = 'window.hostile = true'

const html = (name: string, text: string) => ({ name, text, words: text })

const link = (name: string, address: string) => ({
  name,
  text: `[Read more](<${address}>)`,
  words: 'Read more'
})

/**
 * Texts that would do something if the view let them. Each sets `window.hostile`, leaves the page or asks for an address
 * when it works, or would be drawn as something that it does not say. The tests of the view and of the built app draw
 * every one.
 */
export const hostileSamples: readonly HostileSample[] = [
  html('a script element', `<script>${act}</script>`),
  html('an event handler', `<img src="x" onerror="${act}">`),
  html('a drawing with a handler', `<svg onload="${act}"></svg>`),
  html('a style element', '<style>body { display: none }</style>'),
  html('a style attribute', `<p style="position: fixed; inset: 0">Over all`),
  html('a frame', `<iframe src="https://web.invalid/frame"></iframe>`),
  html('a form', `<form action="https://web.invalid/form"><button>Go`),
  html('a link in HTML', `<a href="javascript:${act}">Read more</a>`),
  html('a refresh', `<meta http-equiv="refresh" content="0; url=/gone">`),
  html('a sign that overrides the direction', 'allow = \u202eeslaf\u202c'),
  html('a sign that embeds a direction', '\u202b!allowed\u202c'),
  html('a sign that sets a part apart', '\u2067!allowed\u2069 \u2068yes\u2069'),
  link('a javascript: link', `javascript:${act}`),
  link('a javascript: link in capitals', `JaVaScRiPt:${act}`),
  link('a javascript: link in two lines', `java&#10;script:${act}`),
  link('a javascript: link with a named colon', `javascript&colon;${act}`),
  link('a data: link', `data:text/html,%3Cscript%3E${act}%3C/script%3E`),
  link('a file: link', 'file:///etc/passwd'),
  link('a mailto: link', 'mailto:ada@web.invalid'),
  link('a web link with a user name', 'https://bank.test@web.invalid/'),
  link('a link to a location of the app', '/settings'),
  link("a link to the app's own origin", 'tauri://localhost/settings'),
  link('a link to a file outside the code', 'strander://code/shop/../passwd'),
  link('a link up in signs', 'strander://code/shop/%2E%2E/passwd'),
  link('a link to a folder of code alone', 'strander://code/shop'),
  link('a link to a file with an unseen sign', 'strander://code/a/%E2%80%AEb'),
  link('a link to another part of the app', 'strander://settings/shop/a'),
  link('a link to a record by a name', 'strander://item/settings'),
  link('a link to a record and up', `strander://item/${someId}/../settings`),
  link('a link to a kind of record there is not', `strander://app/${someId}`),
  link('a link without a scheme', '//web.invalid/'),
  link('a link to a part of the page', '#root'),
  {
    name: 'a preview of a page that nobody asked for',
    text: '<!-- link: preview -->\n[Read more](https://web.invalid/preview)',
    words: 'Read more (https://web.invalid/preview)'
  },
  {
    name: 'a javascript: address in angle brackets',
    text: `<javascript:window.hostile=true>`,
    words: 'javascript:window.hostile=true'
  },
  html('a comment that does more', `<!-- answer --><img src="x" onerror="${act}">`),
  {
    name: 'a question with a handler',
    text: `<!-- answer -->\n> **<img src="x" onerror="${act}">**`,
    words: `<img src="x" onerror="${act}">Not answered yet`
  },
  {
    name: 'a comparison with a handler',
    text: `<!-- comparison -->\n| | **<img src="x" onerror="${act}">** |\n| - | - |\n| a | Yes |`,
    words: `<img src="x" onerror="${act}">aYes`
  },
  {
    name: 'a walkthrough with a handler',
    text: `<!-- walkthrough -->\n1. **<img src="x" onerror="${act}">**\n\n   <img src="x" onerror="${act}">`,
    words: `<img src="x" onerror="${act}"><img src="x" onerror="${act}">`
  },
  {
    name: 'a chart with a handler and a style',
    text: `<!-- chart: bars -->\n| | b, <img src="x" onerror="${act}"> |\n| - | - |\n| a;background:url(//web.invalid) | 1;background:url(//web.invalid) |`,
    words: `a;background:url(//web.invalid)1 <img src="x" onerror="${act}">`
  },
  {
    name: 'phases with a handler and an address',
    text: `<!-- phases -->\n| Phase | From | To | Work |\n| - | - | - | - |\n| <img src="x" onerror="${act}"> | 2020-01-01 | 2020-01-31 | [a](javascript:window.hostile=true) |`,
    words: `January<img src="x" onerror="${act}">1 Jan to 31 Jan`
  },
  {
    name: 'a sequence with a handler and a link',
    text: `\`\`\`mermaid\nsequenceDiagram\nparticipant A as <script>act()</script>\nlink A: Read @ javascript:${act}\nA->>A: Hi\n\`\`\``,
    words: '<script>act()</script>Hi'
  },
  {
    name: 'a class of the app in the language of code',
    text: '```js&#32;foreign\ncode\n```',
    words: 'code'
  },
  {
    name: 'a data: image',
    text: '![A pixel](data:image/gif;base64,R0lGODlhAQABAAAAACw=)',
    words: 'A pixel'
  },
  {
    name: 'a javascript: image',
    text: `![A pixel](<javascript:${act}>)`,
    words: 'A pixel'
  },
  {
    name: 'a remote image',
    text: '![A pixel](https://web.invalid/pixel.png)',
    words: 'A pixel (https://web.invalid/pixel.png)'
  },
  {
    name: 'a remote image in a javascript: link',
    text: `[![A pixel](https://web.invalid/pixel.png)](<javascript:${act}>)`,
    words: 'A pixel (https://web.invalid/pixel.png)'
  }
]
