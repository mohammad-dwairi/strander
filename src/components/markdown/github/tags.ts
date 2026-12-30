/**
 * The tags that GitHub allows in a text, and the element of ours that each is drawn as. No other is ever made of what
 * somebody wrote: a tag that is not here stays the text that it is.
 */
const tags: Readonly<Record<string, string>> = {
  a: 'a',
  abbr: 'span',
  b: 'strong',
  bdo: 'span',
  blockquote: 'blockquote',
  br: 'br',
  caption: 'caption',
  center: 'div',
  cite: 'em',
  code: 'code',
  dd: 'dd',
  del: 'del',
  details: 'details',
  dfn: 'em',
  div: 'div',
  dl: 'dl',
  dt: 'dt',
  em: 'em',
  figcaption: 'div',
  figure: 'div',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  hr: 'hr',
  i: 'em',
  img: 'img',
  ins: 'ins',
  kbd: 'kbd',
  li: 'li',
  mark: 'mark',
  ol: 'ol',
  p: 'p',
  picture: 'span',
  pre: 'pre',
  q: 'q',
  rp: 'rp',
  rt: 'rt',
  ruby: 'ruby',
  s: 'del',
  samp: 'code',
  small: 'small',
  // What a picture would be on another screen. The image in it counts.
  source: '',
  span: 'span',
  strike: 'del',
  strong: 'strong',
  sub: 'sub',
  summary: 'summary',
  sup: 'sup',
  table: 'table',
  tbody: 'tbody',
  td: 'td',
  tfoot: 'tfoot',
  th: 'th',
  thead: 'thead',
  time: 'span',
  tr: 'tr',
  tt: 'code',
  ul: 'ul',
  var: 'em',
  wbr: 'wbr'
}

/** What a tag is drawn as: nothing is said of one that is not allowed, and an empty name is one that is left out. */
export const drawnAs = (tag: string): string | undefined => (Object.hasOwn(tags, tag) ? tags[tag] : undefined)

/** The tags that hold nothing, and so have no end. */
export const isVoid = (tag: string) => ['br', 'hr', 'img', 'source', 'wbr'].includes(tag)

const ends: Readonly<Record<string, readonly string[]>> = {
  dd: ['dd', 'dt'],
  dt: ['dd', 'dt'],
  li: ['li'],
  p: ['p'],
  td: ['td', 'th'],
  th: ['td', 'th'],
  tr: ['td', 'th', 'tr']
}

/** Whether the start of one tag is the end of another before it, whose own end people leave out. */
export const endsBefore = (tag: string, open: string) => Object.hasOwn(ends, tag) && ends[tag].includes(open)

const blocks = new Set([
  'aside',
  'blockquote',
  'details',
  'div',
  'dl',
  'figure',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'ul'
])

/** Whether an element cannot stand in a paragraph. */
export const isBlock = (element: string) => blocks.has(element)
