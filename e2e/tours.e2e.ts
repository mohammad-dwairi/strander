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

const tour = () => $('[role="dialog"][aria-label="Tour of code"]')

const button = (name: string) => tour().$(`button=${name}`)

/** Words of the text that lead to lines. */
const words = (said: string) => tour().$(`span=${said}`)

const dot = (title: string) => tour().$(`nav button[aria-label^="${title}"]`)

/** The lines of the code that are drawn with a class, as they are in sight. */
const linesOf = (name: string) =>
  browser.execute((name) => {
    const { top, bottom } = document.querySelector('.cm-editor')?.getBoundingClientRect() ?? { top: 0, bottom: 0 }
    return [...document.querySelectorAll(`.${name}`)]
      .filter((line) => line.getBoundingClientRect().top >= top && line.getBoundingClientRect().bottom <= bottom + 1)
      .map((line) => line.textContent.trim())
  }, name)

const untilLines = (name: string, ...lines: string[]) =>
  browser.waitUntil(async () => JSON.stringify(await linesOf(name)) === JSON.stringify(lines))

const untilFocused = (...lines: string[]) => untilLines('cm-focusLine', ...lines)

/** How far the strand ends from the middle of the lines that are lit up, or nothing without one. */
const strandAside = () =>
  browser.execute(() => {
    const strand = document.querySelector('[data-keys=tour] > svg[aria-hidden] > rect')?.getBoundingClientRect()
    const lines = [...document.querySelectorAll('.cm-litLine')].map((line) => line.getBoundingClientRect())
    return strand && lines.length > 0
      ? Math.abs(strand.top + strand.bottom - lines[0].top - lines.at(-1)!.bottom) / 2
      : null
  })

const untilStrand = () =>
  browser.waitUntil(async () => {
    const aside = await strandAside()
    return aside !== null && aside < 2
  })

/** The focus goes on to the tour once what was pressed let go of it. */
const untilHeard = () =>
  browser.waitUntil(() => browser.execute(() => document.activeElement?.matches('main [data-column]') ?? false))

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
      text: `It [starts here](strander://code/strander-e2e-codebase/${file}#L${from}). See [who pays](strander://code/strander-e2e-codebase/src/pay.ts#L1).`,
      code: { file: `strander-e2e-codebase/${file}`, lines: { from, to }, commit: written, side: null }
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
          pull: null,
          steps: [
            step('It is kept', 'src/price.ts', 4, 5),
            step('And forgotten', 'src/price.ts', 209, 211),
            {
              title: 'Asked twice',
              text: 'See.\n\n```mermaid\nflowchart LR\n  A[First] --> B[Second]\n```',
              code: null
            }
          ]
        }
      }
    })
    await browser.execute(() => localStorage.clear())
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    await $(`.//*[@role="row"][contains(., "How a price is found")]`).click()
  })

  it('should open over the window and lead through its steps by the dots and by the keys', async () => {
    await tour().$('h1=How a price is found').waitForDisplayed()
    await picture('tour')
    await browser.keys('ArrowRight')
    await untilFocused('if (known) {', 'return known')
    await browser.keys('ArrowRight')
    await untilFocused('export const forget = (id) => {', 'prices.delete(id)', '}')
    await browser.keys('ArrowRight')
    await tour().$('h2=Asked twice').waitForDisplayed()
    await expect(tour().$('.cm-editor')).not.toExist()
    await picture('tour-drawing')
    await dot('It is kept').click()
    await untilFocused('if (known) {', 'return known')
  })

  it('should lead from words to their lines, and to those of another file', async () => {
    await words('starts here').click()
    await untilLines('cm-litLine', 'if (known) {')
    await untilStrand()
    await picture('tour-words')
    await words('who pays').click()
    await untilLines('cm-litLine', 'export const pay = () => price()')
    await untilStrand()
    await button('Back to price.ts').click()
    await untilFocused('if (known) {', 'return known')
  })

  it('should find the lines again when the file changes, and mark a step whose lines did', async () => {
    writeFileSync(`${FOLDER}/src/price.ts`, `// New.\n${PRICE.replace('(known)', '(known?.isFresh)')}`)
    commit('Ask again when it is old')
    await tour().$('span=The code changed since this was written.').waitForDisplayed({ timeout: 10_000 })
    await untilFocused('if (known?.isFresh) {', 'return known')
    await button('See the change').click()
    await untilFocused('if (known) {', 'if (known?.isFresh) {', 'return known')
    await picture('tour-changed')

    await button('The text is still right').click()
    await untilFocused('if (known?.isFresh) {', 'return known')
    await browser.waitUntil(async () => {
      const item = await call<{ details: { content: { steps: { code: { lines: { from: number } } }[] } } }>(
        'read_item',
        {
          workspaceId,
          projectId,
          id
        }
      )
      return item.details.content.steps[0].code.lines.from === 5
    })
    // The other one only moved, which needs nobody.
    await browser.keys('ArrowRight')
    await untilFocused('export const forget = (id) => {', 'prices.delete(id)', '}')
    await expect(tour().$('nav button[data-noted]')).not.toExist()
  })

  it('should leave its tab where it was closed', async () => {
    await browser.keys('Escape')
    await tour().waitForExist({ reverse: true })
    await $('main').$('h2=And forgotten').waitForDisplayed()
    await untilHeard()
    await browser.keys('ArrowLeft')
    await $('main').$('h2=It is kept').waitForDisplayed()
    await browser.keys('ArrowRight')
    await $('main').$('h2=And forgotten').waitForDisplayed()
    // One that has a tab is there to go back to, and does not cover the window again.
    await $(`.//*[@role="row"][contains(., "Overview")]`).click()
    await $('main').$('h2=And forgotten').waitForDisplayed({ reverse: true })
    await $(`.//*[@role="row"][contains(., "How a price is found")]`).click()
    await $('main').$('h2=And forgotten').waitForDisplayed()
    await expect(tour()).not.toExist()
  })

  it('should hear its keys once it is chosen in the contents or by its tab', async () => {
    await untilHeard()
    await browser.keys('ArrowLeft')
    await $('main').$('h2=It is kept').waitForDisplayed()
    // The one that is open already too.
    await $(`.//*[@role="row"][contains(., "How a price is found")]`).click()
    await untilHeard()
    await browser.keys('ArrowRight')
    await $('main').$('h2=And forgotten').waitForDisplayed()
    await $('nav[aria-label="Tabs"]').$('button=How a price is found').click()
    await untilHeard()
    await browser.keys('ArrowRight')
    await $('main').$('h2=Asked twice').waitForDisplayed()
  })
})
