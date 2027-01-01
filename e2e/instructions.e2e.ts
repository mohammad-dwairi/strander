import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { AiApp } from './ai-app'
import { call } from './core'
import { enter } from './enter'
import { picture } from './picture'
import { createProject } from './project'
import { reload } from './reload'

describe('the instructions for AI of a project', () => {
  const workspaceId = newId()
  const projectId = newId()
  const workspace = `Instructions ${workspaceId}`
  const app = new AiApp()

  before(async () => {
    await browser.switchToWindow('main')
    await browser.setWindowSize(1440, 900)
    await createProject({ workspaceId, workspace, projectId })
    await reload()
    await enter(workspace)
  })

  after(async () => {
    app.end()
    await call('turn_agent_access', { isOn: false })
  })

  const settings = async () => {
    await $("header button[aria-label='Settings']").click()
    await $("//*[@role='menuitem'][contains(., 'Project settings')]").click()
  }

  it('should be written in its settings and reach an app before it changes something', async () => {
    await $('main').$("//*[@role='option'][contains(., 'Checkout speed')]").click()
    await expect($('main h1')).toHaveText('Checkout speed')
    await settings()
    const field = $("//textarea[@maxlength='1000']")
    await picture('instructions-empty')
    await field.setValue('Write in simple English.\nAsk me before you close a ticket.')
    await picture('instructions-settings')
    await $('button=Save').click()
    await expect($('main').$('span=AI apps get your instructions for this project.')).toBeDisplayed()
    await picture('instructions-page')

    await call('turn_agent_access', { isOn: true })
    await app.greet('claude-code')
    const create = () => app.do('create_document', { project: projectId, title: 'Plan', text: '' })
    const first = create().catch((error: Error) => error.message)
    await $('button=Allow').click()
    expect(await first).toContain('Ask me before you close a ticket.')
    await expect(create()).resolves.toHaveProperty('id')
  })
})
