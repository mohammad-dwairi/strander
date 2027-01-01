import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { AiApp } from './ai-app'
import { call } from './core'
import { enter } from './enter'
import { press } from './hands'
import { showPanel } from './panels'
import { picture } from './picture'
import { createProject } from './project'
import { reload } from './reload'

const text = `Paying takes four seconds today. Most of that is waiting for the price.

## What changes

The price is asked for once and then kept.

The bank stays as it is. It answers in under a second.

## Steps

1. Ask for the price once
2. Put the receipt into a queue
3. Test it with ten times the customers of today`

describe('the versions of a document in the built app', () => {
  const workspaceId = newId()
  const workspace = `Workspace ${workspaceId}`
  const projectId = newId()
  const name = `Checkout ${newId()}`
  const id = newId()
  const app = new AiApp()
  const panel = () => $('section[aria-label="Comments and versions"]')
  const editor = () => $('main [role=textbox][aria-label=Text]')
  const showVersions = async () => {
    await showPanel('Comments and versions')
    await panel().$('button*=Versions').click()
  }
  const row = (number: number) => panel().$(`button*=Version ${number}`)

  before(async () => {
    await browser.switchToWindow('main')
    await browser.setWindowSize(1440, 900)
    await createProject({ workspaceId, workspace, projectId, name })
    await call('create_item', {
      ...{ workspaceId, projectId, id, folderId: null },
      details: { title: 'How checkout gets faster', content: { kind: 'document', text, screens: 'headings' } }
    })
    await call('save_version', { document: { workspaceId, projectId, id }, revision: 1, name: 'Sent to the team' })
    await call('forget_agent', { app: 'Claude Code' })
    await call('turn_agent_access', { isOn: true })
    await reload()
    await app.greet('claude-code')
    const read = app.do('read_items', { ids: [id] })
    await $('button=Allow').click()
    const { revision } = ((await read).items as { revision: number }[])[0]
    await app.do('change_document', {
      ...{ id, revision, note: 'Shorter, with one more step' },
      replace: [
        { find: 'four seconds', with: 'two seconds' },
        { find: ' It answers in under a second.', with: '' },
        { find: '3. Test it', with: '3. Mail the receipts once a minute\n4. Test it' }
      ]
    })
    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await showPanel('Contents')
    await $("//*[@role='row'][contains(., 'How checkout gets faster')]").click()
  })

  after(async () => {
    app.end()
    await call('turn_agent_access', { isOn: false })
  })

  it('should say above the text what an app changed, and show it word by word', async () => {
    const line = $('main [role=status]:has(strong)')
    await expect(line).toHaveText(expect.stringContaining('Version 2 by Claude Code, 3 changes'))
    await picture('versions-news')

    await line.$('button=See changes').click()
    await expect($('main').$('del=four')).toBeDisplayed()
    await expect($('main').$('ins=two')).toBeDisplayed()
    await showVersions()
    await picture('versions-in-the-text')

    await $('main').$('button=Side by side').click()
    await expect($('main [role=table]')).toBeDisplayed()
    await picture('versions-side-by-side')

    await $('main button[aria-label="Close the version"]').click()
    await expect(editor()).toBeDisplayed()
    await expect(line).not.toExist()
  })

  it('should keep what is typed as a version, and go back to an earlier one', async () => {
    await editor().$('p*=Paying').click()
    await press('More ')
    await panel().$('input').setValue('For the sale')
    await picture('versions-typed')
    await panel().$('button=Save version').click()
    await expect(row(3)).toHaveText(expect.stringContaining('For the sale'))

    await row(1).click()
    await picture('versions-first')
    await $('main').$('button=Go back to this').click()
    await expect(row(4)).toHaveText(expect.stringContaining('Back to version 1'))
    await expect(editor()).toHaveText(expect.stringContaining('Paying takes four seconds today.'))

    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await showVersions()
    await expect(row(4)).toBeDisplayed()
    await expect(editor()).toHaveText(expect.stringContaining('Paying takes four seconds today.'))
  })
})
