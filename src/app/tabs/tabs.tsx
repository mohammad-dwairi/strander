import { type FC, useRef } from 'react'
import { Button } from 'react-aria-components'

import {
  Icon,
  MenuItem,
  MenuLine,
  MORE_WIDTH,
  MoreTabs,
  type TabOrderProps,
  tabStyles,
  useRoom,
  useTabOrder
} from '@components/controls'
import { count } from '@records/words'
import { CloseActions } from './close-actions'
import { ShownActions } from './shown-actions'
import type { Tab } from './tab'
import styles from './tabs.module.css'

/** A name with more letters than this is still known when its end is cut off. */
const LONG = 10

/** The same with what it belongs to, which needs room too. */
const LONG_WITH_OF = 18

const nameOf = ({ title, part = '', of }: Tab) => title + part + (of ? ` · ${of}` : '')

export interface TabsProps {
  readonly tabs: readonly Tab[]
  /** The id of the tab on screen, or nothing for the home page. */
  readonly openId?: string
  /** The ids of the tabs, the one used last first. */
  readonly byUse: readonly string[]
  /** Names the row, which can be one of two. */
  readonly label: string
  /** Whether the person is in the other one of two sides. */
  readonly isIdle: boolean
  /** Whether the page has two sides. */
  readonly isSplit: boolean
  /** Goes to the home page, whose tab only the first side has. */
  readonly onHome?: () => void
  readonly onOpen: (id: string) => void
  readonly onClose: (ids: readonly string[]) => void
  /** Opens the tab again that was closed last. Nothing where none was. */
  readonly onReopen?: () => void
  /** Opens what a tab shows in another window too. */
  readonly onOpenWindow: (id: string) => void
  /** Puts a tab before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void
  /** Goes to a document and presents it. */
  readonly onPresent: (id: string) => void
  /** Shows a tab on the other side too, which is there from then on. */
  readonly onOpenBeside: (id: string) => void
  /** Moves a tab to the other side. Nothing where this one would have nothing left. */
  readonly onMoveAcross?: (id: string) => void
  /** Makes one side of the two. */
  readonly onCloseSplit: () => void
  readonly dropAt: TabOrderProps['dropAt']
}

/** The home page of what is open, which stays the first, and the tabs beside it. */
export const Tabs: FC<TabsProps> = ({
  tabs,
  openId,
  byUse,
  label,
  isIdle,
  isSplit,
  onHome,
  onOpen,
  onClose,
  onReopen,
  onOpenWindow,
  onMove,
  onPresent,
  onOpenBeside,
  onMoveAcross,
  onCloseSplit,
  dropAt
}) => {
  const row = useRef<HTMLElement>(null)
  const hidden = useRoom(row, { byUse, openId, more: MORE_WIDTH })
  const isHidden = ({ id }: Tab) => hidden.includes(id)
  const order = useTabOrder({
    // A tab moves past those that nobody sees.
    tabs: tabs.filter((tab) => !isHidden(tab)).map((tab) => ({ id: tab.id, name: nameOf(tab) })),
    onMove,
    dropAt,
    menuStart: (id) => {
      const tab = tabs.find((tab) => tab.id === id)!
      return (
        <>
          <CloseActions tabs={tabs} tab={tab} isOpen={id === openId} onClose={onClose} />
          <ShownActions tab={tab} isOpen={id === openId} onPresent={() => onPresent(id)} />
        </>
      )
    },
    menuEnd: (id) => (
      <>
        <MenuItem
          icon={<Icon name="split" />}
          name={isSplit ? 'Open on the other side too' : 'Split right'}
          keysOf={id === openId ? 'splitTab' : undefined}
          onAction={() => onOpenBeside(id)}
        />
        <MenuItem
          icon={<Icon name="switch" />}
          name={isSplit ? 'Move to the other side' : 'Split and move right'}
          keysOf={id === openId ? 'moveTab' : undefined}
          isDisabled={!onMoveAcross}
          onAction={() => onMoveAcross?.(id)}
        />
        {isSplit && (
          <MenuItem
            icon={<Icon name="document" />}
            name="Close the split"
            keysOf="closeSplit"
            onAction={onCloseSplit}
          />
        )}
        <MenuLine />
        <MenuItem
          icon={<Icon name="open" />}
          name="Open in new window"
          keysOf={id === openId ? 'openWindow' : undefined}
          onAction={() => onOpenWindow(id)}
        />
        <MenuLine />
        <MenuItem
          icon={<Icon name="undo" />}
          name="Reopen closed tab"
          keysOf="reopenTab"
          isDisabled={!onReopen}
          onAction={onReopen}
        />
      </>
    )
  })
  return (
    <nav
      ref={row}
      data-alone={hidden.length === tabs.length - 1 || undefined}
      aria-label={label}

      data-idle={isIdle || undefined}
      className={`${tabStyles.tabs} ${styles.tabs}`}
    >
      {onHome && (
        <span className={`${tabStyles.tab} ${styles.tab}`} data-kept data-open={!openId || undefined}>
          <Button aria-current={openId ? undefined : 'page'} className={styles.name} onPress={onHome}>
            <Icon name="page" />
            Overview
          </Button>
        </span>
      )}
      {tabs.map((tab) => {
        const { id, icon, title, part, of, change } = tab
        return (
          <span
            key={id}
            {...order.tab(id, `${tabStyles.tab} ${styles.tab}`)}
            data-open={id === openId || undefined}
            data-long={nameOf(tab).length > (of ? LONG_WITH_OF : LONG) || undefined}
            data-of={of && true}
            data-hidden={isHidden(tab) || undefined}
          >
            <Button
              // Or it is read with a space before what is always there.
              aria-label={part && nameOf(tab)}
              aria-current={id === openId ? 'page' : undefined}
              className={styles.name}
              onPress={() => onOpen(id)}
            >
              {icon}
              <span className={styles.title} data-change={change}>
                {title}
              </span>
              {part && <span className={styles.part}>{part}</span>}
              {of && <span className={styles.of}> · {of}</span>}
            </Button>
            <Button
              aria-label={`Close ${nameOf(tab)}`}
              className={`${tabStyles.close} ${styles.close}`}
              onPress={() => onClose([id])}
            >
              <Icon name="close" />
            </Button>
          </span>
        )
      })}
      {hidden.length > 0 && (
        <MoreTabs label={count(hidden.length, 'more tab')} count={hidden.length}>
          {tabs.filter(isHidden).map(({ id, icon, title, part = '', of }) => (
            <MenuItem key={id} id={id} icon={icon} name={title + part} detail={of} onAction={() => onOpen(id)} />
          ))}
        </MoreTabs>
      )}
      {order.over}
    </nav>
  )
}
