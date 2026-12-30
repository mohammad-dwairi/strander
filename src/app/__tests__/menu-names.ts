import { screen } from '@testing-library/react'

/** The name of an item of a menu and its keys, without the words that say what it is. */
export const menuName = (item: HTMLElement) =>
  (item.textContent ?? '').replace(item.querySelector('[slot=description]')?.textContent ?? '', '')

/** The same of each item of the menu that is open. */
export const menuNames = () => screen.getAllByRole('menuitem').map(menuName)
