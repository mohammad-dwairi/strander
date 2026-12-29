import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'

import { keepPageLayout, usePageLayout } from '../kept-layout'
import { moveTo, putBack, resize, takeOff } from '../layout'

beforeEach(() => localStorage.clear())

const layout = (id: string, isHome = false) => renderHook(() => usePageLayout(id, isHome)).result.current

const idsOf = ({ parts }: ReturnType<typeof layout>) => parts.map(({ id }) => id)

it('should begin with every part, in an order for Home and in another one for a workspace', () => {
  expect(idsOf(layout('a', true))).toEqual(['reminders', 'workspaces', 'continue', 'activity', 'pins', 'projects'])
  expect(idsOf(layout('a'))).toEqual(['projects', 'needs', 'continue', 'activity', 'finished', 'sprints', 'pins'])
})

// As Strander 0.1.0 wrote it.
it('should keep off the page what a person hid in 0.1.0', () => {
  localStorage.setItem('hidden-parts', '{"home":["projects","continue"],"acme":["activity"]}')

  expect(layout('home', true).off).toEqual(['projects', 'continue'])
  expect(idsOf(layout('home', true))).toEqual(['reminders', 'workspaces', 'activity', 'pins'])
  expect(layout('acme').off).toEqual(['activity'])
  expect(idsOf(layout('acme'))).not.toContain('activity')
  expect(layout('other').off).toEqual([])
})

it('should keep the hidden ones of another workspace when one is arranged, also in the way of 0.1.0', () => {
  localStorage.setItem('hidden-parts', '{"home":["projects"],"acme":["activity"]}')

  keepPageLayout('acme', takeOff(resize(moveTo(layout('acme'), 'pins', 0), 'pins', 'small'), 'needs'))

  expect(layout('acme').parts.slice(0, 2)).toEqual([
    { id: 'pins', size: 'small' },
    { id: 'projects', size: 'large' }
  ])
  expect(JSON.parse(localStorage.getItem('hidden-parts')!)).toEqual({
    home: ['projects'],
    acme: ['activity', 'needs']
  })
  expect(layout('home', true).off).toEqual(['projects'])
})

it('should put a part back as a small one at the end, and begin again for one workspace alone', () => {
  keepPageLayout('a', takeOff(layout('a'), 'projects'))
  keepPageLayout('b', takeOff(layout('b'), 'needs'))
  keepPageLayout('a', putBack(layout('a'), 'projects'))
  expect(layout('a').parts.at(-1)).toEqual({ id: 'projects', size: 'small' })

  keepPageLayout('a')

  expect(layout('a').parts[0]).toEqual({ id: 'projects', size: 'large' })
  expect(layout('b').off).toEqual(['needs'])
})

it('should keep what always stays on Home, and a part that it does not know yet at the end', () => {
  localStorage.setItem('hidden-parts', '{"home":["reminders","gone",7,"pins","pins"]}')
  localStorage.setItem('page-parts', '{"home":[["activity","large"],["reminders","huge"],["gone","small"],3]}')

  const { parts, off } = layout('home', true)

  expect(off).toEqual(['pins'])
  expect(parts[0]).toEqual({ id: 'activity', size: 'large' })
  expect(parts.slice(1).map(({ id }) => id)).toEqual(['reminders', 'workspaces', 'continue', 'projects'])
})

it.each(['{"x"', 'null', '{"home":"projects"}', '7'])('should show everything when what was kept is %s', (text) => {
  localStorage.setItem('hidden-parts', text)
  localStorage.setItem('page-parts', text)

  expect(layout('home', true).off).toEqual([])
  expect(layout('home', true).parts).toHaveLength(6)
})
