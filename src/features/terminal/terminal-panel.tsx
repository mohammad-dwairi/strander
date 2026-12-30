import { type FC, useEffect, useRef, useState } from 'react'

import { Banner, Icon, IconButton, MenuItem, MenuLine, useRoom, useTabOrder } from '@components/controls'
import { actionIn } from '@components/keymap'
import { TerminalScreen } from '@components/terminal'
import {
  type OpenTerminal,
  programsIn,
  type Terminals,
  type TerminalWithProgram,
  useRunning,
  useTerminals
} from '@records/terminal'
import { errorWords } from '@records/words'
import { CloseTerminal } from './close-terminal'
import { MoreTerminals } from './more-terminals'
import { RenameTerminal } from './rename-terminal'
import styles from './terminal-panel.module.css'
import { TerminalTab } from './terminal-tab'

/** How wide the button for the terminals without room is, with two digits. */
const MORE = 56

interface TerminalPanelProps {
  readonly terminals: Terminals
}

/** The terminals at the bottom of the window, each under a tab. */
export const TerminalPanel: FC<TerminalPanelProps> = ({ terminals }) => {
  const { list, byUse, currentId, failure } = useTerminals(terminals)
  const [asked, setAsked] = useState<TerminalWithProgram>()
  const [renamedId, setRenamedId] = useState<string>()
  const current = list.find(({ id }) => id === currentId)
  // Its shell can end while the person is asked.
  const toClose = list.find(({ id }) => id === asked?.id)
  const renamed = list.find(({ id }) => id === renamedId)
  const close = async (one: OpenTerminal) => {
    const [running] = await programsIn([one.id])
    if (running) {
      setAsked(running)
    } else {
      terminals.close(one.id)
    }
  }
  /** What had the focus before a menu or a dialog of a tab. */
  const before = useRef<Element | null>(null)
  const keepFocus = () => {
    before.current = document.activeElement
  }
  const { data: running = [] } = useRunning()
  const isRunning = ({ id }: OpenTerminal) => running.some((one) => one.id === id)
  const row = useRef<HTMLDivElement>(null)
  const hidden = useRoom(row, { byUse, openId: currentId, more: MORE })
  const isHidden = ({ id }: OpenTerminal) => hidden.includes(id)
  const order = useTabOrder({
    // One moves past those that nobody sees.
    tabs: list.filter((one) => !isHidden(one)),
    onMove: terminals.move,
    onMenu: keepFocus,
    menuStart: (id) => (
      <>
        <MenuItem icon={<Icon name="pencil" />} name="Rename…" keysOf="rename" onAction={() => setRenamedId(id)} />
        <MenuLine />
      </>
    ),
    menuEnd: (id) => (
      <MenuItem
        icon={<Icon name="close" />}
        name="Close"
        keysOf={id === currentId ? 'closeTab' : undefined}
        onAction={() => void close(list.find((one) => one.id === id)!)}
      />
    ),
    onKey: (event, id) => {
      if (actionIn('tabs', event) !== 'rename') {
        return false
      }
      keepFocus()
      setRenamedId(id)
      return true
    }
  })
  const isAsking = Boolean(order.isMenuOpen || renamed || toClose)
  const wasAsking = useRef(false)
  const currentScreen = current?.screen
  // At once, before React Aria would do it a moment later: what is typed in between would be lost. Not in a layout effect,
  // when a dialog still keeps the rest of the window from the focus.
  useEffect(() => {
    const isOver = wasAsking.current && !isAsking
    wasAsking.current = isAsking
    if (!isOver || document.activeElement !== document.body) {
      return
    }
    const { current: element } = before
    if (element instanceof HTMLElement && element.isConnected) {
      element.focus()
    } else {
      currentScreen?.focus()
    }
  }, [isAsking, currentScreen])
  return (
    <section
      aria-label="Terminal"
      className={styles.panel}
      data-keys="terminal"
      // Before the terminal, which would send some keys to its program.
      onKeyDownCapture={(event) => {
        // React tells of a dialog over the panel too.
        if (!event.currentTarget.contains(event.target as Node)) {
          return
        }
        const action = actionIn('terminal', event)
        if (!action) {
          return
        }
        event.preventDefault()
        event.stopPropagation()
        if (event.repeat) {
          return
        }
        if (action === 'newTerminal') {
          terminals.open()
        } else if (current) {
          keepFocus()
          void close(current)
        }
      }}
    >
      <header className={styles.header}>
        <h2 className={styles.title}>Terminal</h2>
        <div ref={row} role="group" aria-label="Terminals" className={styles.tabs}>
          {list.map((one) => (
            <span
              key={one.id}
              {...order.tab(one.id, styles.tab)}
              data-open={one.id === currentId || undefined}
              data-hidden={isHidden(one) || undefined}
            >
              <TerminalTab
                terminal={one}
                isOpen={one.id === currentId}
                isRunning={isRunning(one)}
                onOpen={() => terminals.select(one.id)}
                onClose={() => {
                  keepFocus()
                  void close(one)
                }}
              />
            </span>
          ))}
          {hidden.length > 0 && (
            <MoreTerminals terminals={list.filter(isHidden)} isRunning={isRunning} onOpen={terminals.select} />
          )}
          <span data-kept className={styles.kept}>
            <IconButton icon="plus" label="New terminal" keysOf="newTerminal" onPress={terminals.open} />
          </span>
          {order.over}
        </div>
        <IconButton icon="minus" label="Hide terminal" keysOf="showTerminal" onPress={terminals.hide} />
      </header>
      {failure && (
        <div className={styles.problem}>
          <Banner title={failure.hasOpened ? undefined : 'The terminal did not open'} onRetry={terminals.open}>
            {errorWords(failure.error)}
          </Banner>
        </div>
      )}
      {current && <TerminalScreen key={current.id} screen={current.screen} />}
      {renamed && (
        <RenameTerminal
          name={renamed.name}
          onRename={(name) => {
            terminals.rename(renamed.id, name)
            setRenamedId(undefined)
          }}
          onClose={() => setRenamedId(undefined)}
        />
      )}
      {asked && toClose && (
        <CloseTerminal
          name={toClose.name}
          program={asked.program}
          onSubmit={() => {
            setAsked(undefined)
            terminals.close(toClose.id)
          }}
          onClose={() => setAsked(undefined)}
        />
      )}
    </section>
  )
}
