import { find } from '../scroll/timeline'
import { type Act } from '../stage'
import { startAgents } from './agents'
import { startCompare } from './compare'
import { startInside } from './inside'
import { startLast } from './last'
import { startMenu } from './menu'
import { startName } from './name'
import { startOpen } from './open'
import { startSwitch } from './switch'
import { startTies } from './ties'
import { startTour } from './tour'

/** The page for a large screen. */
export const startDesktop = (): Act[] => {
  const page = find('.on-desktop')
  startName()
  startMenu()
  startInside()
  startCompare()
  startTour()
  return [startOpen(page), ...startTies(), startAgents(), startSwitch(), startLast(page)]
}
