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

The bank stays as it is. It answers in under a second.`

describe('the comments on a document in the built app', () => {
  const workspaceId = newId()
  const workspace = `Workspace ${workspaceId}`
  const projectId = newId()
  const name = `Checkout ${newId()}`
  const id = newId()
  const app = new AiApp()
  const panel = () => $('section[aria-label="Comments and versions"]')
  const editor = () => $('main [role=textbox][aria-label=Text]')
  const apart = () => panel().$('section[aria-label="Changed without a comment"]')

  before(async () => {
    await browser.switchToWindow('main')
    await browser.setWindowSize(1440, 900)
    await createProject({ workspaceId, workspace, projectId, name })
    await call('create_item', {
      ...{ workspaceId, projectId, id, folderId: null },
      details: { title: 'How checkout gets faster', content: { kind: 'document', text, screens: 'headings' } }
    })
    await call('forget_agent', { app: 'Claude Code' })
    await call('turn_agent_access', { isOn: true })
    await reload()
    await app.greet('claude-code')
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await showPanel('Contents')
    await $("//*[@role='row'][contains(., 'How checkout gets faster')]").click()
    await editor().waitForDisplayed()
  })

  after(async () => {
    app.end()
    await call('turn_agent_access', { isOn: false })
  })

  it('should comment on words, and show that an app read and answered it', async () => {
    await browser.execute(() => {
      const editor = document.querySelector<HTMLElement>('main [contenteditable=true]')!
      const words = editor.querySelector('p')!.firstChild!
      editor.focus()
      getSelection()!.setBaseAndExtent(words, 13, words, 25)
    })
    await $('button[aria-label=Comment]').click()
    await panel().$('textarea').waitForDisplayed()
    await press('Too slow. Can it be two?')
    await picture('comments-writing')
    await panel().$('button=Comment').click()
    await expect(editor().$('[data-comment]')).toHaveText('four seconds')
    await expect(panel()).toHaveText(expect.stringContaining('Look at my comments on “How checkout gets faster”'))

    const read = app.do('read_comments', { id })
    await $('button=Allow').click()
    const { revision, open } = (await read) as { revision: number; open: { id: string }[] }
    await expect(panel()).toHaveText(expect.stringContaining('Claude Code read it today at'))

    const comment = open[0].id
    await app.do('change_document', {
      ...{ id, revision, note: 'Faster, and shorter' },
      replace: [
        { find: 'four seconds', with: 'two seconds', comment },
        { find: ' It answers in under a second.', with: '' }
      ]
    })
    await app.do('answer_comment', { id, comment, text: 'Yes, once the price is kept.' })
    await expect(panel()).toHaveText(expect.stringContaining('Yes, once the price is kept.'))
    await expect(panel().$('ul[aria-label="Open comments"]').$('del=four')).toBeDisplayed()
    await expect(apart()).toBeDisplayed()
    await picture('comments-answered')
  })

  it('should undo a change that no comment asked for, and leave the other', async () => {
    await apart().$('button=Undo this change').click()
    await expect(editor()).toHaveText(expect.stringContaining('It answers in under a second.'))
    await expect(editor()).toHaveText(expect.stringContaining('Paying takes two seconds today.'))
    await expect(apart()).toHaveText(expect.stringContaining('You undid this.'))
    await picture('comments-undone')

    await panel().$('button=Close').click()
    await expect(panel().$('button=1 closed comment')).toBeDisplayed()
    await expect(editor().$('[data-comment]')).not.toExist()

    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await showPanel('Comments and versions')
    await expect(panel().$('button=1 closed comment')).toBeDisplayed()
    await expect(editor()).toHaveText(expect.stringContaining('It answers in under a second.'))
  })
})
