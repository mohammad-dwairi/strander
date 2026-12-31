import { mockIPC } from '@tauri-apps/api/mocks'
import { describe, expect, it } from 'vitest'

import buildRs from '../../../src-tauri/build.rs?raw'
import { call, changesRecords, noteOtherWindows } from '../commands'

it("should name the same commands as the core's manifest", () => {
  const list = /const COMMANDS: &\[&str\] = &\[([^\]]*)\]/.exec(buildRs)![1]
  const manifest = [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1])

  expect(Object.keys(changesRecords).sort()).toEqual(manifest.sort())
})

describe('call', () => {
  it('should send the arguments as `args` and return the reply', async () => {
    mockIPC((command, payload) => [command, payload])

    const reply = await call('list_workspaces', {})

    expect(reply).toEqual(['list_workspaces', { args: {} }])
  })

  it("should reject with the core's error as it came", async () => {
    const error = { kind: 'user', code: 'project.changed', message: 'Changed' }
    mockIPC(() => {
      throw error
    })

    await expect(call('list_workspaces', {})).rejects.toEqual(error)
  })

  it('should reject with an internal error when Tauri refuses the call with a text', async () => {
    mockIPC(() => {
      throw 'list_workspaces not allowed by ACL'
    })

    await expect(call('list_workspaces', {})).rejects.toEqual({
      kind: 'internal',
      code: 'app.internal',
      message: 'list_workspaces not allowed by ACL'
    })
  })
})

describe('the other windows', () => {
  it('should be told of a change, and of nothing else, while there are any', async () => {
    const calls: string[] = []
    mockIPC((command) => {
      calls.push(command)
      if (command === 'delete_folder') {
        throw 'refused'
      }
    })
    const ref = {
      workspaceId: 'w',
      projectId: null,
      id: 'i',
      revision: 1
    }

    await call('delete_item', ref)
    expect(calls).toEqual(['delete_item'])

    noteOtherWindows(true)
    try {
      calls.length = 0
      await call('list_workspaces', {})
      await call('push_commits', { workspaceId: 'w', projectId: 'p', id: 'c' })
      await call('delete_item', ref)
      await expect(call('delete_folder', ref)).rejects.toBeTruthy()
      expect(calls).toEqual(['list_workspaces', 'push_commits', 'delete_item', 'tell_windows', 'delete_folder'])
    } finally {
      noteOtherWindows(false)
    }
  })
})
