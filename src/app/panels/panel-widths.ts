import { keepOfWindow } from '@components/window-storage'

export const HIDDEN = 'hidden'

export const shownKeyOf = (panel: string) => `shown-${panel}`

export type Panel =
  | 'contents'
  | 'linked-folders'
  | 'trackers'
  | 'code'
  | 'commit'
  | 'pull-requests'
  | 'activity'
  | 'work'
  | 'questions'
  | 'versions'
  | 'instructions'
  | 'apps'

export const keepPanelShown = (panel: Panel, isShown: boolean) =>
  keepOfWindow(shownKeyOf(panel), isShown ? 'shown' : HIDDEN)
