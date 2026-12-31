import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { FOLDER } from './codebase'
import { enter } from './enter'
import { reload } from './reload'

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>
  }
}

const TRASH = '/tmp/strander-e2e-trash'

/** Calls a command as the page does, and gives the code of its refusal. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) =>
      (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }).then(
        () => undefined,
        (error: { readonly code: string }) => error.code
      ),
    command,
    args
  )

const panel = () => $("section[aria-label='Linked folders']")

const row = (name: string) => panel().$(`.//*[@role="row"][.//*[normalize-space(text())="${name}"]]`)

// The driver's own press with the right button brings no "contextmenu".
const choose = async (name: string, item: string) => {
  // The disk has a file before the panel has read its folder again, and a script does not wait for its row.
  await row(name).waitForDisplayed()
  await browser.execute(
    (row) => {
      const { x, y } = row.getBoundingClientRect()
      row.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x + 60, clientY: y + 12 })
      )
    },
    (await row(name).getElement()) as unknown as HTMLElement
  )
  await $(`.//*[@role="menuitem"][contains(., "${item}")]`).click()
}

const workspaceId = newId()

const projectId = newId()

const name = `Workspace ${workspaceId}`

describe('linked folders in the built app', () => {
  before(async () => {
    if (existsSync(FOLDER)) {
      renameSync(FOLDER, `${FOLDER}-before-${Date.now()}`)
    }
    rmSync(TRASH, { recursive: true, force: true })
    mkdirSync(`${FOLDER}/Contracts`, { recursive: true })
    mkdirSync(`${FOLDER}/Old`)
    writeFileSync(`${FOLDER}/Contracts/bank.txt`, 'A contract\n')
    writeFileSync(`${FOLDER}/notes.txt`, 'Ask the bank\n')
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name })
    await call('create_project', {
      workspaceId,
      id: projectId,
      details: { name: 'Checkout speed', description: '' },
      colour: 'blue'
    })
    await reload()
    await enter(name)
    await $(`.//*[@role="option"][contains(., "Checkout speed")]`).click()
    await $("button[aria-label='Linked folders']").waitForDisplayed()
  })

  it('should link the folder that the person chooses, and show what is in it', async () => {
    const button = $("button[aria-label='Linked folders']")
    if ((await button.getAttribute('aria-pressed')) === 'false') {
      await button.click()
    }
    await panel().$('button=Link a folder').click()
    await $('[role=dialog]').$('button*=Choose folder').click()

    await expect(row('strander-e2e-codebase')).toBeDisplayed()
    await expect(row('Contracts')).toBeDisplayed()
    await expect(row('notes.txt')).toBeDisplayed()
  })

  it('should open a text file and save what is written in it', async () => {
    await row('notes.txt').click()
    const editor = $('main .cm-content')
    await editor.waitForDisplayed()
    await editor.click()
    await browser.keys(['!'])

    await browser.waitUntil(() => readFileSync(`${FOLDER}/notes.txt`, 'utf8').includes('!'))
  })

  it('should move a file by its menu, copy it, and move the copy to the Trash', async () => {
    await choose('notes.txt', 'Move to')
    const dialog = $('[role=dialog]')
    await dialog.$(`.//*[@role="row"][.//*[normalize-space(text())="Old"]]`).click()
    await dialog.$('button=Move').click()
    await browser.waitUntil(() => existsSync(`${FOLDER}/Old/notes.txt`))
    expect(existsSync(`${FOLDER}/notes.txt`)).toBe(false)
    await expect($("[aria-label='Path of the file']")).toHaveText(/Old/)

    await choose('notes.txt', 'Copy')
    await choose('Old', 'Paste')
    await browser.waitUntil(() => existsSync(`${FOLDER}/Old/notes copy.txt`))

    await choose('notes copy.txt', 'Delete')
    await $('[role=dialog]').$('button=Move to Trash').click()
    await browser.waitUntil(() => existsSync(`${TRASH}/notes copy.txt`))
    expect(existsSync(`${FOLDER}/Old/notes copy.txt`)).toBe(false)
  })

  it('should give no Git command a linked folder, nor a way that leads out of it', async () => {
    const folder = await browser.execute(
      async (place) => {
        const all = (await (window as unknown as Core).__TAURI_INTERNALS__.invoke('list_linked_folders', {
          args: place
        })) as { readonly id: string }[]
        return { ...place, id: all[0].id }
      },
      { workspaceId, projectId }
    )
    expect(await call('read_git_state', folder)).toBe('codebase.not-found')
    const old = { project: { workspaceId, projectId }, from: folder.id, path: 'Old', to: folder.id }
    // The first shows that the call is understood, so that the second is refused for the way alone.
    expect(await call('move_linked_entry', { ...old, into: 'Old' })).toBe('code.in-itself')
    expect(await call('move_linked_entry', { ...old, into: '../..' })).toBe('arguments.invalid')
    expect(existsSync(`${FOLDER}/Old`)).toBe(true)
  })
})
