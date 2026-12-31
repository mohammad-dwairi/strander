import './styles/index.css'

import { startAgents } from './acts/agents'
import { startBar } from './acts/bar'
import { startCompare } from './acts/compare'
import { startIndex } from './acts/index-of-all'
import { startLast } from './acts/last'
import { startOpen } from './acts/open'
import { startSwitch } from './acts/switch'
import { startTour } from './acts/tour'
import { startWind } from './acts/wind'
import { startWithin } from './acts/within'
import { find } from './scroll/timeline'
import { startStage } from './stage'
import { startStrands } from './strands'

startAgents()
startCompare()
startIndex()
startBar()
startStage(startStrands(find('.strands')), [
  startOpen(),
  startWind(),
  startWithin(),
  startTour(),
  startSwitch(),
  startLast()
])
