import './styles/index.css'

import { startAgents } from './acts/agents'
import { startCompare } from './acts/compare'
import { startDownload } from './acts/download'
import { startInside } from './acts/inside'
import { startLast } from './acts/last'
import { startList } from './acts/list'
import { startName } from './acts/name'
import { startOpen } from './acts/open'
import { startSwitch } from './acts/switch'
import { startTour } from './acts/tour'
import { find } from './scroll/timeline'
import { startStage } from './stage'
import { startStrands } from './strands'

startName()
startDownload()
startInside()
startCompare()
startStage(startStrands(find('.strands')), [
  startOpen(),
  startTour(),
  ...startAgents(),
  startSwitch(),
  startList(),
  startLast()
])
