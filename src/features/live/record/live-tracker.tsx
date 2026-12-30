import { type FC, use } from 'react'

import { MenuItem, MenuLine, MenuSection } from '@components/controls'
import { shownAs } from '@components/links'
import { TrackerIcon, useWork } from '@records/tracker'
import { errorWords } from '@records/words'
import styles from '../live.module.css'
import { Controls, Part, useIsCompact } from '../part'
import { Done } from './done'
import { Epics } from './epics'
import type { OfTracker } from './live-record'
import { Tickets } from './tickets'
import { partsOfTracker, viewIn, viewName, viewsOf, withView } from './tracker-parts'

export const LiveTracker: FC<OfTracker & { readonly href: string }> = ({ tracker, href, fact, ...part }) => {
  const view = viewIn(href)
  const { onChange } = use(Controls)
  const isCompact = useIsCompact()
  const { works, error } = useWork([tracker])
  const work = works.get(tracker.id)
  const parts = work && partsOfTracker(work, view)
  return (
    <Part
      {...part}
      knot="kind-tracker"
      icon={<TrackerIcon />}
      fact={
        <>
          {fact}
          {parts?.sprint && <span>Sprint {parts.sprint.number}</span>}
          {!isCompact && (view ? <span>{viewName(view)}</span> : <Done parts={parts} />)}
        </>
      }
      choices={
        work &&
        onChange && (
          <>
            <MenuLine />
            <MenuSection title="In the preview">
              {[undefined, ...viewsOf(work)].map((one) => (
                <MenuItem
                  key={one ?? 'short'}
                  name={viewName(one)}
                  isCurrent={!isCompact && one === view}
                  onAction={() => onChange(withView(shownAs(href, 'whole'), one))}
                />
              ))}
            </MenuSection>
          </>
        )
      }
    >
      {error && !work && <p className={styles.rest}>{errorWords(error)}</p>}
      {work && view === 'progress' ? <Epics work={work} /> : parts && <Tickets work={work} parts={parts} view={view} />}
    </Part>
  )
}
