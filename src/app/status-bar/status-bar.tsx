import { type FC, Fragment, type ReactNode } from 'react'

import { Icon } from '@components/controls'
import { UnsavedFiles } from '@features/code'
import { Unsaved } from '@features/items'
import type { ItemSummary } from '@ipc/types/item-summary'
import type { Project } from '@ipc/types/project'
import type { Workspace } from '@ipc/types/workspace'
import type { CodeFiles } from '@records/codebase'
import type { Writings } from '@records/item'
import { useLastSaved } from '@records/saving'
import type { TicketWritings } from '@records/tracker'
import { momentWords } from '@records/words'
import { useSavedBefore } from '@records/workspace'
import styles from './status-bar.module.css'

export interface StatusBarProps {
  readonly workspace?: Workspace
  readonly projects?: readonly Project[]
  /** Every item that is read, of the open project and of the workspace itself. */
  readonly items?: readonly ItemSummary[]
  /** The item on screen, or nothing for a home page. */
  readonly item?: ItemSummary
  /** The names of the folders that it is in, the outermost first. */
  readonly within?: readonly string[]
  /** What the page on screen has all of, such as "Documents". */
  readonly list?: string
  /** The way to a file with code, from its codebase to its name, or to a ticket, from its tracker to its key. */
  readonly way?: readonly string[]
  readonly writings: Writings
  readonly codeFiles: CodeFiles
  readonly ticketWritings: TicketWritings
  /** The programs that run in the terminals. */
  readonly running?: ReactNode
  readonly now: Date
}

/** The way to what is on screen within its project, and when something in the workspace was last saved. */
export const StatusBar: FC<StatusBarProps> = ({
  workspace,
  projects = [],
  items = [],
  item,
  within = [],
  list,
  way,
  writings,
  codeFiles,
  ticketWritings,
  running,
  now
}) => {
  const lastSaved = useLastSaved(workspace?.id)
  const savedBefore = useSavedBefore(workspace?.id)
  const saved = [workspace, ...projects, ...items]
    .filter((record) => record !== undefined)
    .map(({ updatedAt }) => updatedAt)
    .concat(lastSaved ?? [], savedBefore ?? [])
    .map((moment) => Date.parse(moment))
  const path = item ? [...within, item.title] : (way ?? (list ? [list] : []))
  return (
    <footer className={styles.bar}>
      <span className={styles.path}>
        {path.map((step, place) => (
          <Fragment key={place}>
            {place > 0 && <span aria-hidden>›</span>}
            <span className={styles.step}>{step}</span>
          </Fragment>
        ))}
      </span>
      <Unsaved writings={writings} />
      <UnsavedFiles files={codeFiles} />
      <Unsaved writings={ticketWritings} />
      <span className={styles.end}>
        {running}
        {saved.length > 0 && (
          <span className={styles.saved}>
            <Icon name="check" />
            Saved {momentWords(new Date(Math.max(...saved)).toISOString(), now)}
          </span>
        )}
      </span>
    </footer>
  )
}
