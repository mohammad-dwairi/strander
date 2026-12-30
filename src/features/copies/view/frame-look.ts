import type { CSSProperties } from 'react'

const isOfWindow = (rule: CSSRule): rule is CSSStyleRule =>
  rule instanceof CSSStyleRule && rule.selectorText.startsWith(':root')

/**
 * The colors that the window has now, for what is beside a copy. The window is light while a copy is there, because the copy
 * is, and the rest of it stays as the person has it.
 */
export const frameLook = () => {
  const now = getComputedStyle(document.documentElement)
  const names = [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules].filter(isOfWindow))
    .flatMap(({ style }) => [...style].filter((name) => name.startsWith('--')))
  const colors = Object.fromEntries([...new Set(names)].map((name) => [name, now.getPropertyValue(name)]))
  return { ...colors, colorScheme: now.colorScheme } as CSSProperties & Readonly<Record<`--${string}`, string>>
}
