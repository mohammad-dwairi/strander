import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { call } from './core'
import { enter } from './enter'
import { press } from './hands'
import { createProject } from './project'
import { reload } from './reload'

describe('a document that starts from a template in the built app', () => {
  const workspaceId = newId()
  const projectId = newId()
  const id = newId()
  const workspace = `Workspace ${workspaceId}`
  const name = `Project ${projectId}`

  before(async () => {
    await browser.switchToWindow('main')
    await createProject({ workspaceId, workspace, projectId, name })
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
    await press('Pay once')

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
