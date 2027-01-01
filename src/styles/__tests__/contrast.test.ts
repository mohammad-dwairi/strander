import { expect, it } from 'vitest'

import { codeThemes } from '@components/appearance/appearance'
import bannerCss from '@components/controls/banner/banner.module.css?raw'
import buttonCss from '@components/controls/button/button.module.css?raw'
import markdownCss from '@components/markdown/markdown.module.css?raw'
import changeCss from '@features/activity/change/change-page.module.css?raw'
import codeCss from '../code-themes.css?raw'
import css from '../tokens.css?raw'

type Tokens = Readonly<Record<string, string>>

/** The colours that a rule of a sheet gives, by its selector. */
const tokensOf = (css: string, selector: string): Tokens => {
  const start = [' {', ',\n'].map((end) => css.indexOf(`\n${selector}${end}`)).find((start) => start >= 0) ?? -1
  if (start < 0) {
    throw new Error(`There is no rule for ${selector}.`)
  }
  const rule = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...rule.matchAll(/--([a-z\d-]+): (#[0-9a-f]{6,8});/g)].map((m) => [m[1], m[2]]))
}

const codeTokens = (name: string) => ({
  dark: tokensOf(codeCss, `[data-code='${name}']`),
  light: tokensOf(codeCss, `[data-theme='light'] [data-code='${name}']`)
})

const own = codeTokens('strander')

const dark: Tokens = { ...tokensOf(css, ':root'), ...own.dark }

const light: Tokens = {
  ...dark,
  ...tokensOf(css, ":root[data-theme='light']"),
  ...own.light
}

const ofProjects = ['blue', 'teal', 'green', 'gold', 'orange', 'red', 'pink', 'purple']

const ofProject = (colour: string) => {
  const inDark = tokensOf(css, `:root[data-project='${colour}']`)
  return {
    [`dark, ${colour}`]: { ...dark, ...inDark },
    [`light, ${colour}`]: {
      ...light,
      ...inDark,
      ...tokensOf(css, `:root[data-theme='light'][data-project='${colour}']`)
    }
  }
}

const both: Readonly<Record<string, Tokens>> = {
  dark,
  light,
  ...Object.assign({}, ...ofProjects.map(ofProject))
}

const luminance = (tokens: Tokens, name: string) => {
  const hex = tokens[name]
  if (!hex) {
    throw new Error(`There is no colour token ${name}.`)
  }
  const [r, g, b] = [1, 3, 5].map((start) => {
    const part = parseInt(hex.slice(start, start + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (tokens: Tokens, one: string, other: string) => {
  const [dark, light] = [luminance(tokens, one), luminance(tokens, other)].sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

const grounds = [
  'bg-frame',
  'bg-panel',
  'bg-raised',
  'bg-tab',
  'bg-card',
  'bg-row-hover',
  'bg-row-selected',
  'bg-frame-hover',
  'bg-button-hover'
]

const glows = ['glow-home', ...ofProjects.map((name) => `glow-${name}`)]

/** Every colour of the terminal but black, which a program draws grounds with. */
const ofTerminal = Object.keys(dark).filter((name) => name.startsWith('term-') && name !== 'term-black')

/** The words of code, which are read on the line that has the cursor too. */
const ofCode = Object.keys(dark).filter(
  (name) => name.startsWith('code-') && !['ground', 'line', 'selection', 'match', 'found'].includes(name.slice(5))
)

const ofCanvas = ['red', 'orange', 'yellow', 'green', 'cyan', 'purple'].map((name) => `canvas-${name}`)

const cards = ofCanvas.map((name) => `${name}-ground`)

/** The colours with one more, `mixed`: so much of a colour on a ground. */
const withMixed = (tokens: Tokens, colour: string, share: number, ground: string): Tokens => {
  const part = (name: string, start: number) => parseInt(tokens[name].slice(start, start + 2), 16)
  const mixed = [1, 3, 5].map((start) =>
    Math.round(share * part(colour, start) + (1 - share) * part(ground, start))
      .toString(16)
      .padStart(2, '0')
  )
  return { ...tokens, mixed: `#${mixed.join('')}` }
}

type Pair = [ink: string, least: number, on: string[]]

const pairs: readonly Pair[] = [
  ['text-strong', 4.5, [...grounds, ...glows, ...cards]],
  ['text-default', 4.5, [...grounds, ...glows, ...cards]],
  [
    'text-muted',
    4.5,
    ['bg-frame', 'bg-panel', 'bg-raised', 'bg-row-hover', 'bg-tab', 'bg-card', 'bg-button-hover', ...cards]
  ],
  // The icons in the strips at the sides.
  ['text-muted', 3, glows],
  [
    'text-danger',
    4.5,
    ['bg-frame', 'bg-panel', 'bg-raised', 'bg-tab', 'bg-row-hover', 'bg-row-selected', 'bg-button-hover']
  ],
  [
    'on-colour',
    4.5,
    ['mark-workspace', ...ofProjects.map((name) => `mark-${name}`), 'action', 'action-hover', 'danger', 'danger-hover']
  ],
  ...ofProjects.map((name): Pair => [`project-${name}`, 3, ['bg-frame', 'bg-panel', 'bg-raised', 'bg-row-hover']]),
  ['line-field', 3, ['bg-field', 'bg-raised', 'bg-panel']],
  ['accent', 3, grounds],
  ...['done', 'waiting'].flatMap((name): Pair[] => [
    [name, 4.5, ['bg-panel', 'bg-row-hover', 'bg-card', 'bg-button-hover']],
    [name, 3, ['bg-row-selected', 'bg-raised']]
  ]),
  ['under-way', 4.5, ['bg-panel', 'bg-row-hover', 'bg-card']],
  ['running', 3, ['bg-frame', 'bg-raised', 'bg-row-selected']],
  ['agent-working', 4.5, ['bg-frame', 'bg-card']],
  ['agent-working', 3, ['bg-panel', 'bg-row-selected', 'bg-row-hover']],
  ['agent-line', 3, ['bg-tab']],
  // What stands on a canvas itself: names, the words of lines, and lines.
  ...['text-default', 'text-muted', 'agent-line', ...ofCanvas].map((name): Pair => [name, 4.5, ['bg-board']]),
  ['line-field', 3, ['bg-board', 'bg-card']],
  ['text-strong', 4.5, ['agent-ground']],
  ['text-default', 4.5, ['agent-ground']],
  ['text-muted', 4.5, ['agent-ground']],
  ['marker', 3, ['bg-panel', 'bg-raised']],
  ['kind-document', 3, grounds],
  ['kind-canvas', 3, grounds],
  ['kind-page', 3, grounds],
  ['kind-tour', 3, grounds],
  ['kind-scratch', 3, grounds],
  ['kind-tracker', 3, grounds],
  ['kind-code', 3, grounds],
  ['kind-folder', 3, grounds],
  ...['blue', 'yellow', 'purple', 'green', 'orange', 'cyan'].map((name): Pair => [
    `graph-${name}`,
    3,
    ['bg-panel', 'bg-row-hover', 'bg-row-selected']
  ]),
  // The name of a group on its colour, and the label of a line in its own.
  ['bg-panel', 4.5, ofCanvas],
  ...ofCanvas.map((ink): Pair => [ink, 4.5, ['bg-panel', `${ink}-ground`]]),
  ...['light', 'dark'].flatMap((name): Pair[] => {
    const paper = `paper-${name}`
    const grounds = ['', '-raised', '-hover', '-selected'].map((ground) => paper + ground)
    return [
      [`${paper}-strong`, 4.5, grounds],
      [`${paper}-default`, 4.5, grounds],
      [`${paper}-muted`, 4.5, grounds.slice(0, 3)],
      [`${paper}-field`, 3, grounds.slice(0, 2)]
    ]
  }),
  ['tip', 3, ['bg-raised']],
  ...[1, 2, 3, 4].flatMap((place): Pair[] => [
    [`chart-${place}`, 3, ['bg-panel']],
    [`paper-light-chart-${place}`, 3, ['paper-light']],
    [`paper-dark-chart-${place}`, 3, ['paper-dark']]
  ]),
  ['paper-light-tip', 3, ['paper-light-raised']],
  ['paper-dark-tip', 3, ['paper-dark-raised']],
  // The sign of a warning on the ground of one.
  ['paper-light-note-line', 3, ['paper-light-note']],
  ['paper-dark-note-line', 3, ['paper-dark-note']],
  ['paper-light-danger', 4.5, ['paper-light', 'paper-light-raised']],
  ['paper-light-accent', 3, ['paper-light', 'paper-light-selected']],
  ['paper-light-default', 4.5, ['paper-light-note']],
  ['paper-dark-accent', 3, ['paper-dark', 'paper-dark-selected']],
  ['paper-dark-danger', 4.5, ['paper-dark', 'paper-dark-raised']],
  ['paper-dark-default', 4.5, ['paper-dark-note']],
  ...ofCode.map((name): Pair => [name, 4.5, ['code-ground', 'code-line']]),
  // The numbers of the lines stand beside the ground of a change, and not on it.
  ...ofCode
    .filter((name) => name !== 'code-gutter')
    .map((name): Pair => [name, 4.5, ['diff-added', 'diff-modified', 'diff-removed']]),
  ...['added', 'modified', 'removed', 'conflicted', 'ignored'].map((name): Pair => [
    `git-${name}`,
    4.5,
    ['bg-panel', 'bg-row-hover', 'bg-row-selected', 'bg-tab']
  ]),
  ['code-text', 4.5, ['code-selection', 'code-match', 'code-found']],
  ['text-strong', 4.5, ['code-found', 'found']],
  ...ofTerminal.map((name): Pair => [name, 4.5, ['bg-panel']])
]

it.each(Object.keys(both).flatMap((theme) => pairs.map((pair) => [theme, ...pair] as const)))(
  'should give, in the %s theme, %s at least %d:1 on every ground it is drawn on',
  (theme, ink, least, on) => {
    const tokens = both[theme]
    const failing = on.filter((ground) => contrast(tokens, ink, ground) < least)

    expect(failing.map((g) => `${g}: ${contrast(tokens, ink, g).toFixed(2)}`)).toEqual([])
  }
)

it.each(Object.keys(both))(
  'should have words and a sign that can be told apart from the tint of a pinned note in the %s theme',
  (theme) => {
    const tokens = both[theme]
    const tint = /--pinned-note-ground: color-mix\(in srgb, var\(--accent\) (\d+)%, var\(--bg-panel\)\)/
    const tinted = withMixed(tokens, 'accent', Number(tint.exec(css)?.[1]) / 100, 'bg-panel')

    expect(contrast(tinted, 'accent', 'mixed')).toBeGreaterThanOrEqual(3)
    for (const ink of ['text-strong', 'text-default', 'pinned-note-muted']) {
      expect(contrast(tinted, ink, 'mixed')).toBeGreaterThanOrEqual(4.5)
    }
  }
)

it.each(Object.keys(both))(
  'should have words and a sign that can be told apart from the tint of a message in the %s theme',
  (theme) => {
    const [most, least] = [...bannerCss.matchAll(/--share: (\d+)%/g)].map((found) => Number(found[1]) / 100)
    const tints = [
      ['text-muted', least],
      ['done', most],
      ['waiting', most],
      ['text-danger', most]
    ] as const

    for (const [tone, share] of tints) {
      const tinted = withMixed(both[theme], tone, share, 'bg-panel')
      expect(contrast(tinted, tone, 'mixed')).toBeGreaterThanOrEqual(3)
      expect(contrast(tinted, 'text-default', 'mixed')).toBeGreaterThanOrEqual(4.5)
      expect(contrast(tinted, 'text-muted', 'mixed')).toBeGreaterThanOrEqual(4.5)
    }
  }
)

it.each(Object.keys(both))(
  'should have words that are easy to read on what a change added or removed in the %s theme',
  (theme) => {
    const tintsIn = (css: string) => [
      ...css.matchAll(/color-mix\(in srgb, var\(--(text-(?:added|removed))\) (\d+)%, transparent\)/g)
    ]
    const tints = [changeCss, markdownCss].flatMap(tintsIn)

    expect(tints.map(([, tone]) => tone)).toEqual(['text-added', 'text-removed', 'text-added', 'text-removed'])
    for (const [, tone, share] of tints) {
      const tinted = withMixed(both[theme], tone, Number(share) / 100, 'bg-raised')
      for (const ink of [tone, 'text-strong', 'text-default', 'text-muted']) {
        expect(contrast(tinted, ink, 'mixed')).toBeGreaterThanOrEqual(4.5)
      }
    }
  }
)

it.each(Object.keys(both))('should have buttons with words that are easy to read in the %s theme', (theme) => {
  const fillsOf = (kind: string) =>
    [...buttonCss.matchAll(new RegExp(`\\n\\.${kind}(?:\\[[a-z-]+\\])? \\{[^}]*?--fill: (\\d+)%`, 'g'))].map(
      (found) => Number(found[1]) / 100
    )
  const kinds = [
    ['primary', 'accent', 'text-strong'],
    ['danger', 'text-danger', 'text-danger']
  ] as const

  for (const [kind, colour, ink] of kinds) {
    const fills = fillsOf(kind)
    expect(fills).toHaveLength(3)
    for (const fill of fills) {
      expect(contrast(withMixed(both[theme], colour, fill, 'bg-raised'), ink, 'mixed')).toBeGreaterThanOrEqual(4.5)
    }
  }
})

/** Their makers decide how strong each word is. The text itself has to be easy to read all the same. */
it.each(codeThemes.map(({ id }) => id))(
  'should have every colour of code in the theme %s, on a dark and on a light ground',
  (name) => {
    const { dark, light } = codeTokens(name)
    const names = Object.keys(own.dark).filter((token) => token.startsWith('code-'))

    for (const tokens of [dark, light]) {
      expect(Object.keys(tokens)).toEqual(expect.arrayContaining(names))
      expect(contrast(tokens, 'code-text', 'code-ground')).toBeGreaterThan(4)
    }
    expect(luminance(dark, 'code-ground')).toBeLessThan(0.1)
    expect(luminance(light, 'code-ground')).toBeGreaterThan(0.8)
  }
)
