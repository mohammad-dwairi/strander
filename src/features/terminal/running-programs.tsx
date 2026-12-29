import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { afterFocusReturns, Menu, MenuItem, MenuSection } from '@components/controls'
import type { RunningProgram } from '@ipc/types/running-program'
import { goToTerminal, type Terminals, useRunning, useTerminals } from '@records/terminal'
import styles from './running-programs.module.css'

export interface RunningProgramsProps {
  readonly terminals: Terminals
}

const nameOf = ({ program }: RunningProgram) => program ?? 'A program'

/**
 * What runs in the terminals of every window, also while they are hidden. One program is named, and more of them are in a
 * menu. A press leads to the terminal.
 */
export const RunningPrograms: FC<RunningProgramsProps> = ({ terminals }) => {
  const { data: running = [] } = useRunning()
  const { list } = useTerminals(terminals)
  const [first, ...others] = running
  if (!first) {
    return null
  }
  /** In this window the name of the tab, which can be the person's own. */
  const placeOf = ({ id, folder, window }: RunningProgram) => {
    const name = list.find((one) => one.id === id)?.name ?? folder ?? 'Local'
    return window ? `${window} · ${name}` : name
  }
  const goTo = ({ id, window }: RunningProgram) => (window === null ? terminals.goTo(id) : void goToTerminal(id))
  if (others.length === 0) {
    return (
      <Button className={styles.running} onPress={() => goTo(first)}>
        <span className={styles.dot} />
        <span className={styles.words}>
          {nameOf(first)} in {placeOf(first)}
        </span>
      </Button>
    )
  }
  const items = (programs: readonly RunningProgram[]) =>
    programs.map((one) => (
      <MenuItem
        key={one.id}
        id={one.id}
        icon={<span className={styles.dot} />}
        name={nameOf(one)}
        detail={placeOf(one)}
        onAction={() => afterFocusReturns(() => goTo(one))}
      />
    ))
  const here = running.filter(({ window }) => window === null)
  const elsewhere = running.filter(({ window }) => window !== null)
  return (
    <Menu
      label="Running programs"
      placement="top end"
      trigger={
        <Button className={styles.running}>
          <span className={styles.dot} />
          <span className={styles.words}>{running.length} running</span>
        </Button>
      }
    >
      {here.length > 0 && <MenuSection title="This window">{items(here)}</MenuSection>}
      {elsewhere.length > 0 && <MenuSection title="Other windows">{items(elsewhere)}</MenuSection>}
    </Menu>
  )
}
