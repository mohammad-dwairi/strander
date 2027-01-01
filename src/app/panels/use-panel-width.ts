import { useKeptSize } from '@components/controls'

/** The narrowest and the widest a panel at a side can be made. In a narrow window it is drawn narrower than it was made. */
const NARROWEST = 220

const WIDEST = 640

/** How wide the person made a panel at a side on this Mac, or its first width. */
export const usePanelWidth = (
  panel: 'contents' | 'details' | 'ticket' | 'activity' | 'questions' | 'versions' | 'instructions' | 'apps',
  first: number
) => useKeptSize(`width-${panel}`, first, NARROWEST, WIDEST)
