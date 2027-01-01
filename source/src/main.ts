import './styles/index.css'

import { startAgents } from './acts/agents'
import { startCompare } from './acts/compare'
import { startDownload } from './acts/download'
import { startInside } from './acts/inside'
import { startLast } from './acts/last'
import { startMenu } from './acts/menu'
import { startName } from './acts/name'
import { startOpen } from './acts/open'
import { startSwitch } from './acts/switch'
import { startTies } from './acts/ties'
import { startTour } from './acts/tour'
import { find } from './scroll/timeline'
import { startStage } from './stage'
import { startStrands } from './strands'

startName()
startMenu()
startDownload()
startInside()
startCompare()
startTour()
startStage(startStrands(find('.strands')), [startOpen(), ...startTies(), startAgents(), startSwitch(), startLast()])
