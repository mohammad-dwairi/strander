import './styles/index.css'

import { startAgents } from './acts/agents'
import { startBar } from './acts/bar'
import { startCompare } from './acts/compare'
import { startLast } from './acts/last'
import { startOpen } from './acts/open'
import { startSwitch } from './acts/switch'
import { startWind } from './acts/wind'
import { startWithin } from './acts/within'
import { find } from './scroll/timeline'
import { startStage } from './stage'
import { startStrands } from './strands'

startAgents()
startCompare()
startBar()
startStage(startStrands(find('.strands')), [startOpen(), startWind(), startWithin(), startSwitch(), startLast()])
