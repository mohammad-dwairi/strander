import { afterEach, expect, it, vi } from 'vitest'

import { chooseCodeTheme, chooseTheme, onThemeChange, showAppearance } from '../appearance'

const { dataset } = document.documentElement

/** Stands in for the Mac, which has the theme that its settings say. */
const mac = (isLight: boolean) => {
  const listeners: (() => void)[] = []
  const query = {
    matches: isLight,
    addEventListener: (_: string, listener: () => void) => void listeners.push(listener)
  }
  vi.stubGlobal('matchMedia', () => query)
  return (isLight: boolean) => {
    query.matches = isLight
    for (const listener of listeners) {
      listener()
    }
  }
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('should be dark until the person chooses, and keep what they chose for the next launch', () => {
  mac(true)
  showAppearance()
  expect([dataset.theme, dataset.code]).toEqual(['dark', 'strander'])

  chooseTheme('light')
  chooseCodeTheme('dracula')
  expect([dataset.theme, dataset.code]).toEqual(['light', 'dracula'])

  dataset.theme = dataset.code = ''
  showAppearance()
  expect([dataset.theme, dataset.code]).toEqual(['light', 'dracula'])
})

it('should go along with the Mac only when the person chose that', () => {
  const turn = mac(true)
  showAppearance()
  const told = vi.fn()
  const forget = onThemeChange(told)

  chooseTheme('system')
  expect(dataset.theme).toBe('light')
  turn(false)
  expect(dataset.theme).toBe('dark')
  chooseTheme('dark')
  turn(true)
  expect(dataset.theme).toBe('dark')
  expect(told).toHaveBeenCalledTimes(4)
  forget()
})

it('should look again when another window chose something, and not when it kept something else', () => {
  mac(false)
  showAppearance()
  const told = vi.fn()
  const forget = onThemeChange(told)
  localStorage.setItem('theme', 'light')

  window.dispatchEvent(new StorageEvent('storage', { key: 'tabs' }))
  expect(told).not.toHaveBeenCalled()

  window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))
  expect(told).toHaveBeenCalled()
  expect(dataset.theme).toBe('light')
  forget()
})

it('should have its theme before the page is drawn, the same that it has after', async () => {
  const start = () => {
    vi.resetModules()
    // @ts-expect-error It is a script of the page and gives nothing.
    return import('../../../../public/first-theme.js')
  }
  for (const isLight of [true, false]) {
    for (const kept of ['dark', 'light', 'system', 'sepia', undefined]) {
      mac(isLight)
      if (kept === undefined) {
        localStorage.clear()
      } else {
        localStorage.setItem('theme', kept)
      }

      dataset.theme = ''
      await start()
      const first = dataset.theme
      showAppearance()
      expect([kept, isLight, first]).toEqual([kept, isLight, dataset.theme])
    }
  }
})

it('should take no theme that there is none of', () => {
  mac(false)
  localStorage.setItem('theme', 'sepia')
  localStorage.setItem('code-theme', 'constructor')
  showAppearance()
  expect([dataset.theme, dataset.code]).toEqual(['dark', 'strander'])
})
