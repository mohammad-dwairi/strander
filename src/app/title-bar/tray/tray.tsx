import { type FC, useRef } from 'react'
import { Button } from 'react-aria-components'

import { useRoom } from '@app/tabs'
import { Icon, MenuItem, useTabOrder } from '@components/controls'
import type { Project } from '@ipc/types/project'
import { Strand } from '@records/project'
import { Lead, type LeadProps } from './lead'
import { ProjectMenu, type ProjectMenuProps } from './project-menu'
import styles from './tray.module.css'

/** How much wider the arrow is with a number beside it. */
const MORE = 24

/** A name with more letters than this is still known when its end is cut off, and that of the one on screen stays longer. */
const LONG = 6
const LONG_OPEN = 13

export interface TrayProps extends LeadProps, Omit<ProjectMenuProps, 'hidden' | 'onOpenWindow' | 'onCloseProject'> {
  /** The projects that are open, in the order of the person. */
  readonly open: readonly Project[]
  /** Their ids, the one used last first. */
  readonly byUse: readonly string[]
  readonly onClose: (id: string) => void
  /** Opens a project in another window too. */
  readonly onOpenWindow: (id: string) => void
  /** Puts a project before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void
}

/** A workspace and its projects that are open, which lie side by side in the title bar. */
export const Tray: FC<TrayProps> = ({
  workspace,
  isOnPage,
  onPage,
  project,
  open,
  byUse,
  recent,
  onGoTo,
  onShowAll,
  onClose,
  onOpenWindow,
  onMove
}) => {
  const row = useRef<HTMLDivElement>(null)
  const openId = project?.id
  const hidden = useRoom(row, { byUse, openId, more: MORE })
  const isHidden = ({ id }: Project) => hidden.includes(id)
  const order = useTabOrder({
    // A project moves past those that nobody sees.
    tabs: open.filter((one) => !isHidden(one)).map(({ id, details: { name } }) => ({ id, name })),
    onMove,
    menuEnd: (id) => (
      <>
        <MenuItem icon={<Icon name="open" />} name="Open in new window" onAction={() => onOpenWindow(id)} />
        <MenuItem icon={<Icon name="close" />} name="Close" onAction={() => onClose(id)} />
      </>
    )
  })
  return (
    <div ref={row} data-tauri-drag-region className={styles.room}>
      <div className={styles.tray}>
        <Lead workspace={workspace} isOnPage={isOnPage} onPage={onPage} />
        {open.length > 0 && (
          <nav aria-label="Open projects" className={styles.projects}>
            {open.map((one) => {
              const { id, colour, details } = one
              const isOpen = id === openId
              return (
                <span
                  key={id}
                  {...order.tab(id, styles.tab)}
                  title={details.name}
                  data-open={isOpen || undefined}
                  data-long={details.name.length > (isOpen ? LONG_OPEN : LONG) || undefined}
                  data-hidden={isHidden(one) || undefined}
                >
                  <Button aria-current={isOpen ? 'page' : undefined} className={styles.name} onPress={() => onGoTo(id)}>
                    <Strand colour={colour} />
                    <span className={styles.title}>{details.name}</span>
                  </Button>
                  <Button aria-label={`Close ${details.name}`} className={styles.close} onPress={() => onClose(id)}>
                    <Icon name="close" />
                  </Button>
                </span>
              )
            })}
          </nav>
        )}
        <ProjectMenu
          project={project}
          hidden={open.filter(isHidden)}
          recent={recent}
          onGoTo={onGoTo}
          onShowAll={onShowAll}
          onOpenWindow={() => openId && onOpenWindow(openId)}
          onCloseProject={() => openId && onClose(openId)}
        />
      </div>
      {order.over}
    </div>
  )
}
