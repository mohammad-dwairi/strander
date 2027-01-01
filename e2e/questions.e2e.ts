import { $, browser, expect } from '@wdio/globals'
import { v7 as newId } from 'uuid'

import { call } from './core'
import { enter } from './enter'
import { showPanel } from './panels'
import { picture } from './picture'
import { createProject } from './project'
import { reload } from './reload'

describe('the questions of a project in the built app', () => {
  const workspaceId = newId()
  const workspace = `Workspace ${workspaceId}`
  const projectId = newId()
  const name = `Checkout ${newId()}`
  const place = { workspaceId, projectId }
  const asked = 'How long may a price stay the same during the sale?'
  const panel = () => $('section[aria-label=Questions]')
  const heading = () => $('main article h1')

  const ask = (question: string, labels: string[], more: object = {}) =>
    call('ask_question', {
      ...{ ...place, id: newId() },
      details: { question, context: '', labels, answers: [], waiting: [], ...more }
    })

  before(async () => {
    await browser.switchToWindow('main')
    await createProject({ workspaceId, workspace, projectId, name })
    const trackerId = newId()
    await call('create_tracker', {
      tracker: { ...place, id: trackerId },
      ...{ key: 'PAY', details: { name: 'Payments', usesSprints: false } }
    })
    const ticketId = newId()
    await call('create_ticket', {
      ...{ tracker: { ...place, id: trackerId }, id: ticketId, properties: [], spot: { beforeId: null } },
      start: { kind: 'task', title: 'Keep a price for less time', partOf: null }
    })
    await ask('Which shops go first?', ['sale', 'shops'])
    await ask(asked, ['prices', 'sale'], {
      context: 'In the sale, shops change prices several times a day, so a customer could pay the old one.',
      answers: [
        { answer: 'One hour', means: 'A wrong price is gone after an hour.' },
        { answer: 'A day, as now', means: 'Nothing changes.' }
      ],
      waiting: [ticketId]
    })
    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
  })

  it('should be asked beside the page that is open', async () => {
    await showPanel('Questions')
    await panel().$('button[aria-label="Ask a question"]').click()
    await panel().$('textarea[aria-label="Your question"]').setValue('Who may change prices?')
    await picture('questions-ask')
    await panel().$('button=Ask').click()

    await expect(panel().$('form')).not.toExist()
    await expect(panel().$('ul[aria-label="Open questions"]')).toHaveText(
      expect.stringContaining('Who may change prices?')
    )
  })

  it('should be decided, which a new start still shows', async () => {
    await panel().$(`button*=${asked}`).click()
    await expect(heading()).toHaveText(asked)
    await $('main').$("//*[@role='radiogroup']//label[contains(., 'One hour')]").click()
    await $('main').$('textarea').setValue('A wrong price costs us more.')
    await picture('questions-deciding')
    await $('main').$('button=Decide').click()
    await expect($('main section[aria-label=Decision]')).toHaveText(
      expect.stringContaining('A wrong price costs us more.')
    )
    await picture('questions-decided')

    await reload()
    await enter(workspace)
    await $('main').$(`//*[@role='option'][contains(., '${name}')]`).click()
    await $('nav[aria-label=Tabs]').$('button=Overview').click()
    await expect($('main ul[aria-label="Open questions"]')).not.toHaveText(expect.stringContaining(asked))
    await picture('questions-home')
    await $('main').$('button=All questions').click()
    await expect($('main ul[aria-label="Decided questions"]')).toHaveText(expect.stringContaining('One hour'))
    await picture('questions-all')
  })
})
