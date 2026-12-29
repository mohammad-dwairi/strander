import { keepOfWindow, readOfWindow } from '@components/window-storage'

const LAST = 'last-workspace'

const ONLY = 'only-workspace'

/** The id of the workspace that was open last in this window, for when it comes back. */
export const lastWorkspace = () => readOfWindow(LAST)

/** Keeps the id for the next launch. Without it, Home is opened. */
export const keepLastWorkspace = (id: string) => keepOfWindow(LAST, id)

/** The id of the workspace that this window was opened for. It leads to no other one, unless that is Home. */
export const onlyWorkspace = () => readOfWindow(ONLY)

/** Keeps for which one a window was opened, or with nothing that it leads to Home like the first. */
export const keepOnlyWorkspace = (id = '') => keepOfWindow(ONLY, id)
