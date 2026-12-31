import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { enter } from './enter'
import { reload } from './reload'

interface Core {
  readonly __TAURI_INTERNALS__: {
    readonly invoke: (command: string, args: object) => Promise<unknown>
  }
}

/** Calls a command as the page does. */
const call = (command: string, args: object) =>
  browser.execute(
    (command, args) => (window as unknown as Core).__TAURI_INTERNALS__.invoke(command, { args }),
    command,
    args
  )

describe('a document that starts from a template in the built app', () => {
  const workspaceId = newId()
  const projectId = newId()
  const id = newId()
  const workspace = `Workspace ${workspaceId}`
  const name = `Project ${projectId}`

  before(async () => {
    await browser.switchToWindow('main')
    await call('create_workspace', { id: workspaceId, name: workspace })
    await call('create_project', { workspaceId, id: projectId, details: { name, description: '' }, colour: 'blue' })
    await call('create_item', {
      workspaceId,
      projectId,
      id,
      folderId: null,
      details: { title: 'Begun document', content: { kind: 'document', text: '', screens: 'headings' } }
    })
    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await $('main').$('button*=Begun document').click()
  })

  after(() => call('delete_project', { workspaceId, id: projectId, revision: 1 }))

  it('should have its headings with one press, and the cursor where the person writes first', async () => {
    const main = $('main')
    await main.$('button*=Goal, approach').click()
    await main.$('h2=Open questions').waitForDisplayed()
    for (const key of 'Pay once') {
      await browser.keys(key)
    }

    await main.$('p=Pay once').waitForDisplayed()
    await main.$('span=Saved').waitForDisplayed()
    const item = await call('read_item', { workspaceId, projectId, id })
    expect(item).toMatchObject({
      details: {
        content: {
          text: '## Goal\n\nPay once\n\n## Approach\n\n## Decisions\n\n## Steps\n\n- [ ]\n- [ ]\n\n## Open questions'
        }
      }
    })
  })
})
