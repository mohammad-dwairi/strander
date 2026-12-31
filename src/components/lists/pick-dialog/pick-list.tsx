import { type FC, type KeyboardEvent, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { Autocomplete, Header, Input, Menu, MenuItem, MenuSection, SearchField, useFilter } from 'react-aria-components'

import { Marked } from '../marked'
import styles from './pick-dialog.module.css'

export interface PickRow {
  readonly id: string
  readonly name: string
  /** What tells it from others of that name, such as where it is. */
  readonly note?: string
  readonly icon: ReactNode
}

export interface PickListProps {
  readonly title: string
  /** What the search looks through, such as "Find a folder". */
  readonly find: string
  readonly rows: readonly PickRow[]
  /** The same rows in parts with a title each. */
  readonly parts?: readonly { readonly title: string; readonly rows: readonly PickRow[] }[]
  readonly noMatch: string
  /** Hears what is typed, when it is looked for elsewhere: then every row fits. */
  readonly onType?: (text: string) => void
  /** What is typed already. */
  readonly typed?: string
  /** Whether what was typed last is still looked for, so that Return waits for it. */
  readonly isLooking?: boolean
  readonly autoFocus?: boolean
  readonly onPick: (id: string) => void
}

/** Rows to choose one from, found by typing. Return or a press takes one, and there is nothing to confirm. */
export const PickList: FC<PickListProps> = ({
  title,
  find,
  rows,
  parts,
  noMatch,
  onType,
  typed,
  isLooking = false,
  autoFocus,
  onPick
}) => {
  const { contains } = useFilter({ sensitivity: 'base' })
  const menu = useRef<HTMLDivElement>(null)
  /** Whether the person pressed Return before what they typed was found. */
  const [isAwaited, setAwaited] = useState(false)
  const pickFirst = () => {
    if (rows.length > 0) {
      onPick(rows[0].id)
    }
  }
  const pickAwaited = useEffectEvent(pickFirst)
  useEffect(() => {
    if (isAwaited && !isLooking) {
      pickAwaited()
    }
  }, [isAwaited, isLooking])
  /** Rows that come after the last letter have none that is chosen. Return takes the first one, which looks chosen then. */
  const takeFirst = (event: KeyboardEvent) => {
    const isWord = event.key === 'Enter' && !event.nativeEvent.isComposing
    if (!onType || !isWord) {
      return
    }
    if (menu.current?.querySelector('[data-focused]')) {
      return
    }
    if (isLooking) {
      setAwaited(true)
    } else {
      pickFirst()
    }
  }
  const drawRow = ({ id, name, note, icon }: PickRow) => (
    <MenuItem key={id} id={id} textValue={name} className={styles.item} onAction={() => onPick(id)}>
      {icon}
      <span className={styles.name}>
        <Marked text={name} marks={[]} />
      </span>
      {note && (
        <span className={styles.note}>
          <Marked text={note} marks={[]} />
        </span>
      )}
    </MenuItem>
  )
  return (
    <Autocomplete
      filter={onType ? undefined : contains}
      defaultInputValue={typed}
      onInputChange={(text) => {
        setAwaited(false)
        onType?.(text)
      }}
    >
      <SearchField aria-label={find} autoFocus={autoFocus}>
        <Input placeholder={find} onKeyDownCapture={takeFirst} className={styles.find} />
      </SearchField>
      <Menu
        ref={menu}
        data-first={onType && true}
        aria-label={title}
        className={styles.menu}
        renderEmptyState={() => <p className={styles.nothing}>{noMatch}</p>}
      >
        {parts
          ? parts.map(({ title, rows }) => (
              <MenuSection key={title}>
                <Header className={styles.part}>{title}</Header>
                {rows.map(drawRow)}
              </MenuSection>
            ))
          : rows.map(drawRow)}
      </Menu>
    </Autocomplete>
  )
}
