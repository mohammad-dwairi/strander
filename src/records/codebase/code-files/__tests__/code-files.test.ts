import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CodeFile } from '@ipc/types/code-file'
import type { CommandError } from '@ipc/types/command-error'
import { codeTabId } from '../../places'
import { createCodeFiles, REST } from '..'

const codebase = { workspaceId: 'w', projectId: 'p', id: 'c' }

const id = codeTabId({ codebaseId: 'c', path: 'main.rs' })

const refusal = (code: string): CommandError => ({
  kind: 'user',
  code,
  message: code
})

/** A file on the disk, whose stamp is its text, and what the core answers instead when it fails. */
let disk: string | undefined

let canWrite: boolean

let failure: string | undefined

let saves: string[]

const files = () =>
  createCodeFiles({
    read: async ({ known }): Promise<CodeFile | null> => {
      if (disk === undefined) {
        throw refusal('code.not-found')
      }
      const text = disk
      return known === text ? null : { text, stamp: text, canWrite }
    },
    save: async ({ stamp, text }) => {
      if (failure) {
        throw refusal(failure)
      }
      if (disk === undefined) {
        throw refusal('code.not-found')
      }
      if (stamp !== disk) {
        throw refusal('code.changed')
      }
      saves.push(text)
      disk = text
      return text
    }
  })

beforeEach(() => {
  vi.useFakeTimers()
  disk = 'one'
  canWrite = true
  failure = undefined
  saves = []
})

afterEach(() => vi.useRealTimers())

const open = async () => {
  const all = files()
  await all.open(codebase, 'main.rs')
  const file = () => all.all().get(id)!
  const text = () => file().editor!.text().toString()
  /** Types at the start of the file. */
  const type = (typed: string) => {
    const host = document.createElement('div')
    document.body.append(host)
    const unmount = file().editor!.mount(host)
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { getData: () => typed } })
    host.querySelector('.cm-content')!.dispatchEvent(event)
    unmount()
  }
  const rest = () => vi.advanceTimersByTimeAsync(REST)
  return { all, file, text, type, rest }
}

describe('the open files', () => {
  it('should save once the person rests, on the state that was saved before', async () => {
    const { file, type, rest } = await open()

    type('a')
    type('b')
    expect(file().isUnsaved).toBe(true)
    expect(saves).toEqual([])
    await rest()
    expect(saves).toHaveLength(1)
    expect(file()).toMatchObject({ isUnsaved: false, isChanged: true })

    type('c')
    await rest()
    expect(saves).toHaveLength(2)
  })

  it('should save at once what is typed when a file is closed, and end it then', async () => {
    const { all, type } = await open()
    type('a')

    all.end(id)
    await vi.advanceTimersByTimeAsync(0)

    expect(disk).toBe('aone')
    expect(all.all().size).toBe(0)
  })

  it('should take nothing that is typed while a file is on its way to another place', async () => {
    const { all, text, type } = await open()
    const release = all.hold('c', (path) => path === 'main.rs')
    type('a')
    all.rewrite(id, 'one', 'two')
    expect(text()).toBe('one')

    release()
    type('b')
    expect(text()).toBe('bone')
  })

  it('should follow the disk while nothing is typed', async () => {
    const { all, text } = await open()
    disk = 'by another program'

    await all.check(id)

    expect(text()).toBe('by another program')
    expect(saves).toEqual([])
  })

  it('should write over nothing that another program wrote, and keep what was typed', async () => {
    const { all, file, text, type, rest } = await open()
    type('a')
    disk = 'theirs'
    await rest()

    expect(disk).toBe('theirs')
    expect(file().error?.code).toBe('code.changed')
    expect(text()).toBe('aone')
    type('b')
    await rest()
    all.saveAll()
    await all.check(id)
    expect(disk).toBe('theirs')
    expect(file().error?.code).toBe('code.changed')
  })

  it('should say whether the disk has all that is typed in a codebase, also while a save is under way', async () => {
    const { all, type } = await open()
    type('a')
    void all.save(id)
    type('b')
    expect(await all.settle('c')).toBe(true)
    expect([...disk!].sort().join('')).toBe('abeno')

    type('d')
    failure = 'code.read-only'
    expect(await all.settle('other')).toBe(true)
    expect(await all.settle('c')).toBe(false)
  })

  it('should keep the text that the person chooses', async () => {
    const mine = await open()
    mine.type('a')
    disk = 'theirs'
    await mine.all.check(id)
    expect(mine.file().error?.code).toBe('code.changed')
    await mine.all.keepMine(id)
    expect(disk).toBe('aone')
    expect(mine.file()).toMatchObject({ isUnsaved: false, error: undefined })

    const theirs = await open()
    theirs.type('b')
    disk = 'theirs again'
    await theirs.all.check(id)
    await theirs.all.takeTheirs(id)
    expect(theirs.text()).toBe('theirs again')
    expect(disk).toBe('theirs again')
    expect(theirs.file()).toMatchObject({ isUnsaved: false, error: undefined })
  })

  it('should not take what was there before its own save for a change', async () => {
    const { all, text, type } = await open()
    type('a')
    // The read starts, and the save is done before its answer is here.
    disk = 'one'
    const check = all.check(id)
    const save = all.save(id)
    await Promise.all([check, save])
    await all.check(id)

    expect(text()).toBe('aone')
    expect(disk).toBe('aone')
  })

  it('should keep what could not be saved when its tab is closed, and save it later', async () => {
    const { all, file, text, type } = await open()
    type('a')
    failure = 'code.not-allowed'

    all.end(id)
    await vi.advanceTimersByTimeAsync(0)
    expect(file()).toMatchObject({ isUnsaved: true, isEnding: false })
    expect(file().error?.code).toBe('code.not-allowed')
    // Nothing on the disk changed, so to look at it again heals nothing and starts no save.
    await all.check(id)
    expect(file().error?.code).toBe('code.not-allowed')

    failure = undefined
    await all.open(codebase, 'main.rs')
    expect(text()).toBe('aone')
    await all.save(id)
    expect(disk).toBe('aone')
  })

  it('should tell that a file is gone, and go on when it is back', async () => {
    const { all, file } = await open()
    disk = undefined
    await all.check(id)
    expect(file().error?.code).toBe('code.not-found')

    disk = 'one'
    await all.check(id)

    expect(file().error).toBeUndefined()
  })

  it('should let go of the files of a codebase that is unlinked', async () => {
    const { all, type, rest } = await open()
    type('a')

    all.drop(codebase.id)
    await rest()

    expect(all.all().size).toBe(0)
    expect(saves).toEqual([])
  })

  it('should save at once what is put back elsewhere, and take that back', async () => {
    const { all, file, text } = await open()

    all.rewrite(id, 'one', 'two')
    await vi.advanceTimersByTimeAsync(0)
    expect(disk).toBe('two')
    expect(file()).toMatchObject({ isUnsaved: false, isChanged: true })

    all.undo(id)
    await vi.advanceTimersByTimeAsync(0)
    expect(disk).toBe('one')
    all.redo(id)
    await vi.advanceTimersByTimeAsync(0)
    expect([disk, text()]).toEqual(['two', 'two'])
  })

  it('should put nothing back in a text that the person did not see, or a file that cannot be written', async () => {
    const { all, text } = await open()
    all.rewrite(id, 'older', 'two')
    expect(text()).toBe('one')

    // Another program wrote it meanwhile, so the person chooses.
    disk = 'newer'
    all.rewrite(id, 'one', 'two')
    await vi.advanceTimersByTimeAsync(0)
    expect(disk).toBe('newer')
    expect(all.all().get(id)!.error?.code).toBe('code.changed')
    await all.takeTheirs(id)
    canWrite = false
    disk = 'locked'
    await all.check(id)
    all.rewrite(id, 'locked', 'two')
    expect(text()).toBe('locked')
  })
})
