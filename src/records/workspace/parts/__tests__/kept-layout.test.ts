import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'

import { keepPageLayout, usePageLayout } from '../kept-layout'
import { moveTo, putBack, takeOff } from '../layout'

beforeEach(() => localStorage.clear())

const layout = (id: string, isHome = false) => renderHook(() => usePageLayout(id, isHome)).result.current

const HOME = [['begin'], ['reminders', 'workspaces'], ['continue'], ['activity', 'pins'], ['projects']]

const WORKSPACE = [['projects'], ['needs', 'continue'], ['finished', 'sprints'], ['activity', 'pins']]

it('should begin with every part, in rows for Home and in others for a workspace', () => {
  expect(layout('a', true)).toEqual({ rows: HOME, off: [] })
  expect(layout('a')).toEqual({ rows: WORKSPACE, off: [] })
})

it('should keep the rows and what is off for each workspace alone', () => {
  keepPageLayout('home', takeOff(layout('home', true), 'projects'))
  keepPageLayout('acme', takeOff(moveTo(layout('acme'), 'pins', { row: 0, at: 0 }), 'needs'))

  expect(layout('acme')).toEqual({
    rows: [['pins', 'projects'], ['continue'], ['finished', 'sprints'], ['activity']],
    off: ['needs']
  })
  expect(layout('home', true)).toEqual({ rows: HOME.slice(0, 4), off: ['projects'] })
  expect(layout('other')).toEqual({ rows: WORKSPACE, off: [] })
})

it('should begin again for one workspace alone', () => {
  keepPageLayout('a', putBack(takeOff(layout('a'), 'projects'), 'projects'))
  keepPageLayout('b', takeOff(layout('b'), 'needs'))
  expect(layout('a').rows.at(-1)).toEqual(['projects'])

  keepPageLayout('a')

  expect(layout('a').rows).toEqual(WORKSPACE)
  expect(layout('b').off).toEqual(['needs'])
})

it('should keep what always stays on Home, and what no row has at the end', () => {
  localStorage.setItem('hidden-parts', '{"home":["reminders","gone",7,"pins","pins"]}')
  localStorage.setItem('page-rows', '{"home":[["activity","activity","gone",3],["pins"],"projects",["activity"]]}')

  expect(layout('home', true)).toEqual({
    rows: [['activity'], ['begin'], ['reminders', 'workspaces'], ['continue'], ['projects']],
    off: ['pins']
  })
})

it('should never have four in a row', () => {
  localStorage.setItem('page-rows', '{"a":[["projects","needs","continue","finished"]]}')

  expect(layout('a').rows).toEqual([
    ['projects', 'needs', 'continue'],
    ['finished', 'sprints'],
    ['activity', 'pins']
  ])
})

it.each(['{"x"', 'null', '{"home":"projects"}', '7'])('should show everything when what was kept is %s', (text) => {
  localStorage.setItem('hidden-parts', text)
  localStorage.setItem('page-rows', text)

  expect(layout('home', true)).toEqual({ rows: HOME, off: [] })
})
