import { useKeptSize } from '@components/controls'

/** The same for the height of a panel at the bottom. */
const LOWEST = 120

const HIGHEST = 1200

/** How high the person made a panel at the bottom on this Mac, or its first height. */
export const usePanelHeight = (panel: 'terminal' | 'git', first: number) =>
  useKeptSize(`height-${panel}`, first, LOWEST, HIGHEST)
