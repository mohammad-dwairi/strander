import './styles/index.css'

import { startDesktop } from './acts'
import { startDownload } from './acts/download'
import { startPhone } from './phone'
import { find } from './scroll/timeline'
import { startStage } from './stage'
import { startStrands } from './strands'

/** The same is in `styles/phone.css`. */
const PHONE = '(max-width: 859px), (max-width: 960px) and (max-height: 500px)'

startDownload()
const add = startStage(startStrands(find('.strands')))

/** Each page is started when it is shown first, because it measures itself. A phone that is turned keeps its page. */
const phone = window.matchMedia(PHONE)
const waiting = new Map([
  [true, startPhone],
  [false, startDesktop]
])
const show = () => {
  const start = waiting.get(phone.matches)
  waiting.delete(phone.matches)
  add(start?.() ?? [])
}
phone.addEventListener('change', show)
show()
