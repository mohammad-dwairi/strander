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

interface Step {
  readonly title: string
  readonly text: string
  readonly code: { readonly file: string; readonly lines: unknown; readonly commit: string | null } | null
}

const workspaceId = newId()

const projectId = newId()

const ADDRESS = 'strander://code/strander-e2e-codebase/src/'

const KEEP = [
  'const DAY = 24 * 60 * 60 * 1000',
  'const prices = new Map()',
  '',
  'export const kept = (id) => {',
  '  const found = prices.get(id)',
  '  return found && Date.now() - found.at < DAY ? found.priced : null',
  '}',
  '',
  'export const keep = (priced) => {',
  '  prices.set(priced.id, { priced, at: Date.now() })',
  '}',
  ''
].join('\n')

const git = (...args: string[]) => execFileSync('git', args, { cwd: FOLDER, encoding: 'utf8' })

const tour = () => $('[role="dialog"][aria-label="Tour of code"]')

const button = (name: string) => tour().$(`button=${name}`)

const line = (number: number) => tour().$(`.cm-line:nth-child(${number})`)

const text = () => tour().$('[contenteditable="true"][aria-label="Text of the step"]')

const drag = async (from: number, to: number) => {
  const [start, end] = [await line(from), await line(to)]
  await browser
    .action('pointer')
    .move({ origin: start, x: 0, y: 0 })
    .down()
    .move({ origin: end, x: 0, y: 0, duration: 200 })
    .up()
    .perform()
}

/** The driver's own press with the right button brings no "contextmenu". */
const takeLine = async (number: number, into: string) => {
  const line = $('main').$(`.cm-line:nth-child(${number})`)
  await line.waitForDisplayed()
  const menu = $('[role=menu][aria-label=Code]')
  // The file can be drawn before it hears a press.
  await browser.waitUntil(async () => {
    await browser.execute(
      (line) => {
        const { x, y, height } = line.getBoundingClientRect()
        const at = { clientX: x + 40, clientY: y + height / 2 }
        line.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ...at }))
      },
      await line.getElement()
    )
    return menu.isExisting()
  })
  await menu.$(`.//*[@role="menuitem"][contains(., "${into}")]`).click()
}

const untilSteps = async (isSo: (steps: readonly Step[]) => boolean) => {
  let steps: readonly Step[] = []
  const wait = browser.waitUntil(
    async () => {
      const items = await call<{ id: string; kind: string }[]>('list_items', { workspaceId, projectId })
      const { id } = items.find(({ kind }) => kind === 'tour')!
      const item = await call<{ details: { content: { steps: Step[] } } }>('read_item', { workspaceId, projectId, id })
      steps = item.details.content.steps
      return isSo(steps)
    },
    { timeout: 5000 }
  )
  await wait.catch(() => {
    throw new Error(`The steps were not saved as expected: ${JSON.stringify(steps)}`)
  })
  return steps
}

describe('a tour that a person writes in the built app', () => {
  let commit = ''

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
    writeFileSync(`${FOLDER}/src/keep.ts`, KEEP)
    writeFileSync(`${FOLDER}/src/pay.ts`, 'export const pay = () => keep()\n')
    git('add', '--all')
    git('commit', '-m', 'Keep a price')
    commit = git('rev-parse', 'HEAD').trim()

    await browser.switchToWindow('main')
    const name = `Writes ${workspaceId}`
    await createProject({ workspaceId, workspace: name, projectId })
    await call('link_codebase', { workspaceId, projectId, id: newId() })
    await browser.execute(() => localStorage.clear())
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
  })

  it('should start with its name and open over the window', async () => {
    await $('button[aria-label="New"]').click()
    await $('.//*[@role="menuitem"][contains(., "Tour")]').click()
    await $('[role="dialog"] input').setValue('How a price is kept')
    await $('button=Create tour').click()
    await tour().$('textarea[aria-label="Name of the tour"]').waitForDisplayed()
    await button('Add a step').click()
  })

  it('should get a step with a file that is found by its name, and lines that are dragged over', async () => {
    await browser.keys('It stays for a day')
    await tour().$('input').setValue('keep')
    await tour().$('.//*[@role="menuitem"][contains(., "keep.ts")]').click()
    await line(6).waitForDisplayed()
    await drag(4, 7)
    await tour().$('span=Lines 4 to 7').waitForDisplayed()
    const [step] = await untilSteps(([step]) => Boolean(step?.code?.lines && step.title))
    expect(step).toEqual({
      title: 'It stays for a day',
      text: '',
      code: { file: 'strander-e2e-codebase/src/keep.ts', lines: { from: 4, to: 7 }, commit, side: null }
    })
    await picture('tour-new-step')
  })

  it('should join words to lines', async () => {
    await text().click()
    await browser.keys('Kept for a day')
    await browser.execute(() => {
      const words = document.activeElement!.querySelector('p')!.firstChild!
      getSelection()!.setBaseAndExtent(words, 0, words, 4)
    })
    await button('Point at code').click()
    await tour().$('span=Drag over the lines that “Kept” is about').waitForDisplayed()
    await picture('tour-point')
    await drag(5, 5)
    await button('Other lines').waitForDisplayed()
    await browser.waitUntil(() => tour().$('svg > rect').isExisting())
    await picture('tour-pointed')
    await untilSteps(([{ text }]) => text === `[Kept](${ADDRESS}keep.ts#L5) for a day`)
  })

  it('should join them to those of another file instead', async () => {
    await button('Other lines').click()
    await button('Another file').click()
    await tour().$('input').setValue('pay')
    await tour().$('.//*[@role="menuitem"][contains(., "pay.ts")]').click()
    await tour().$('.//*[contains(@class, "cm-line")][contains(., "pay")]').waitForDisplayed()
    await line(1).click()
    await untilSteps(([{ text }]) => text === `[Kept](${ADDRESS}pay.ts?at=${commit}#L1) for a day`)
    await button('Back to keep.ts').waitForDisplayed()
    await button('Done').click()
    await tour().$('h2=It stays for a day').waitForDisplayed()
  })

  it('should take lines from where they are read', async () => {
    await browser.keys('Escape')
    await tour().waitForExist({ reverse: true })
    await $('button[aria-label="Code"]').click()
    await $('.//*[@role="row"][contains(., "src")]').click()
    await $('.//*[@role="row"][contains(., "keep.ts")]').click()
    await takeLine(2, 'Add to “How a price is kept”')
    await $('span=Step 2 of “How a price is kept”').waitForDisplayed()
    await picture('tour-added')
    await $('button=Undo').click()
    await untilSteps((steps) => steps.length === 1)

    await takeLine(2, 'Add to “How a price is kept”')
    await $('button=Write it').click()
    await tour().$('span=Line 2').waitForDisplayed()
    await untilSteps((steps) => steps[1]?.code?.commit === commit)
  })

  it('should change its order by the keys', async () => {
    await tour().$('nav button[aria-label="How a price is kept"]').click()
    await picture('tour-order')
    const handle = await tour().$('button[aria-label="Drag It stays for a day"]').getElement()
    await browser.execute((element) => element.focus(), handle)
    // A drag by the keys begins with the next frame of the window. A key that comes before it is lost.
    const target = () =>
      browser.execute(() => {
        const place = document.querySelector('[aria-label="All steps"] [data-drop-target] [role=button]')
        return place?.getAttribute('aria-label')
      })
    await browser.keys('Enter')
    await browser.waitUntil(async () => (await target())?.startsWith('Insert between'))
    await browser.keys('ArrowDown')
    await browser.waitUntil(async () => (await target())?.startsWith('Insert after'))
    await browser.keys('Enter')
    await untilSteps((steps) => steps[1]?.title === 'It stays for a day')
  })

  it('should start with lines that are read', async () => {
    await browser.keys('Escape')
    await button('Done').click()
    await browser.keys('Escape')
    await tour().waitForExist({ reverse: true })
    await $('.//*[@role="row"][contains(., "keep.ts")]').click()
    await takeLine(9, 'New tour with these lines')
    await $('[role="dialog"] input').setValue('What keeps a price')
    await picture('tour-new')
    await $('button=Create tour').click()
    await tour().$('span=Line 9').waitForDisplayed()
    await tour().$('input[aria-label="Title of the step"], textarea[aria-label="Title of the step"]').waitForDisplayed()
  })
})
