import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { AiApp } from './ai-app'
import { call } from './core'
import { enter } from './enter'
import { showPanel } from './panels'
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
    await call('forget_agent', { app: 'Claude Code' })
    await reload()
    await enter(workspace)
  })

  after(async () => {
    app.end()
    await call('turn_agent_access', { isOn: false })
  })

  it('should be written in their panel and reach an app before it changes something', async () => {
    await $('main').$("//*[@role='option'][contains(., 'Checkout speed')]").click()
    await expect($('main h1')).toHaveText('Checkout speed')
    await showPanel('Instructions for AI')
    const field = $("textarea[maxlength='1000']")
    await expect(field).toBeDisplayed()
    await picture('instructions-empty')
    await field.setValue('- Write in simple English.\n- Ask me before you close a ticket.')
    await browser.waitUntil(async () => {
      const [project] = await call<{ details: { instructions: string } }[]>('list_projects', { workspaceId })
      return project?.details.instructions.endsWith('ticket.')
    })
    await picture('instructions-written')

    await call('turn_agent_access', { isOn: true })
    await app.greet('claude-code')
    const create = () => app.do('create_document', { project: projectId, title: 'Plan', text: '' })
    const first = create().catch((error: Error) => error.message)
    await $('button=Allow').click()
    expect(await first).toContain('Ask me before you close a ticket.')
    await expect(create()).resolves.toHaveProperty('id')
  })
})
