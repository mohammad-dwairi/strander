import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { FOLDER, startEmpty } from './codebase'
import { call } from './core'
import { enter } from './enter'
import { picture } from './picture'
import { createProject } from './project'
import { reload } from './reload'

const workspaceId = newId()

const projectId = newId()

const id = newId()

const PRICE = [
  '/** What a basket costs. */',
  'export const price = async (basket) => {',
  '  const known = kept(basket.id)',
  '  if (known) {',
  '    return known',
  '  }',
  '  return ask(basket)',
  '}',
  ...Array.from({ length: 200 }, (_, at) => `// ${at}`),
  'export const forget = (id) => {',
  '  prices.delete(id)',
  '}',
  ''
].join('\n')

const git = (...args: string[]) => execFileSync('git', args, { cwd: FOLDER, encoding: 'utf8' })

const commit = (message: string) => {
  git('add', '--all')
  git('commit', '--allow-empty', '-m', message)
  return git('rev-parse', 'HEAD').trim()
}

const button = (name: string) => $('main').$(`button=${name}`)

/** The lines that the step is about, as they are in sight. */
const focused = () =>
  browser.execute(() => {
    const { top, bottom } = document.querySelector('main .cm-editor')?.getBoundingClientRect() ?? { top: 0, bottom: 0 }
    return [...document.querySelectorAll('main .cm-focusLine')]
      .filter((line) => line.getBoundingClientRect().top >= top && line.getBoundingClientRect().bottom <= bottom)
      .map((line) => line.textContent.trim())
  })

const untilFocused = (...lines: string[]) =>
  browser.waitUntil(async () => JSON.stringify(await focused()) === JSON.stringify(lines))

/** Where the strand ends, and where the lines are, in the middle of both. */
const strandAside = () =>
  browser.execute(() => {
    const middleOf = (from: DOMRect, to: DOMRect) => (from.top + to.bottom) / 2
    const strand = document.querySelector('main article svg[aria-hidden] > rect')!.getBoundingClientRect()
    const lines = [...document.querySelectorAll('main .cm-focusLine')].map((line) => line.getBoundingClientRect())
    return Math.abs(middleOf(strand, strand) - middleOf(lines[0], lines.at(-1)!))
  })

describe('a tour of code in the built app', () => {
  before(async () => {
    startEmpty()
    for (const [name, value] of [
      ['user.name', 'Someone'],
      ['user.email', 'someone@example.com'],
      ['commit.gpgsign', 'false']
    ]) {
      git('config', name, value)
    }
    mkdirSync(`${FOLDER}/src`)
    writeFileSync(`${FOLDER}/src/price.ts`, PRICE)
    writeFileSync(`${FOLDER}/src/pay.ts`, 'export const pay = () => price()\n')
    const written = commit('Price a basket')

    await browser.switchToWindow('main')
    const name = `Tours ${workspaceId}`
    await createProject({ workspaceId, workspace: name, projectId })
    await call('link_codebase', { workspaceId, projectId, id: newId() })
    const step = (title: string, file: string, from: number, to: number) => ({
      title,
      text: `About it. See [who pays](strander://code/strander-e2e-codebase/src/pay.ts#L1).`,
      file: `strander-e2e-codebase/${file}`,
      lines: { from, to },
      commit: written
    })
    await call('create_item', {
      workspaceId,
      projectId,
      id,
      folderId: null,
      details: {
        title: 'How a price is found',
        content: {
          kind: 'tour',
          text: 'It is asked for once.',
          steps: [step('It is kept', 'src/price.ts', 4, 5), step('And forgotten', 'src/price.ts', 209, 211)]
        }
      }
    })
    await browser.execute(() => localStorage.clear())
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    await $(`.//*[@role="row"][contains(., "How a price is found")]`).click()
  })

  it('should lead through the code by its steps and by the keys', async () => {
    await $('main').$('h1=How a price is found').waitForDisplayed()
    await expect($('main').$('section[aria-label="Files of the tour"]')).toBeDisplayed()
    await button('Next').click()
    await untilFocused('if (known) {', 'return known')
    await browser.waitUntil(async () => (await strandAside()) < 2)
    await picture('tour')

    await browser.keys('ArrowRight')
    await untilFocused('export const forget = (id) => {', 'prices.delete(id)', '}')
    await browser.waitUntil(async () => (await strandAside()) < 2)
    await browser.keys('ArrowLeft')
    await untilFocused('if (known) {', 'return known')
  })

  it('should show another file while the tour waits', async () => {
    await $('main').$('button=who pays').click()
    await untilFocused('export const pay = () => price()')
    await picture('tour-aside')
    await button('Back to step 1').click()
    await untilFocused('if (known) {', 'return known')
  })

  it('should find the lines again when the file changes, and mark a step whose lines did', async () => {
    writeFileSync(`${FOLDER}/src/price.ts`, `// New.\n${PRICE.replace('(known)', '(known?.isFresh)')}`)
    commit('Ask again when it is old')
    await $('main').$('span=The code changed since this was written.').waitForDisplayed({ timeout: 10_000 })
    await untilFocused('if (known) {', 'if (known?.isFresh) {', 'return known')
    await picture('tour-changed')

    await button('The text is still right').click()
    await untilFocused('if (known?.isFresh) {', 'return known')
    await browser.waitUntil(async () => {
      const item = await call<{ details: { content: { steps: { lines: { from: number } }[] } } }>('read_item', {
        workspaceId,
        projectId,
        id
      })
      return item.details.content.steps[0].lines.from === 5
    })
    // The other one only moved, which needs nobody.
    await browser.keys('ArrowRight')
    await untilFocused('export const forget = (id) => {', 'prices.delete(id)', '}')
    await expect($('main').$('p*=to look at')).not.toExist()
  })
})
