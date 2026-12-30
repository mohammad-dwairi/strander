import { type FC, type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react'
import {
  Autocomplete,
  Input,
  ListBox,
  ListBoxItem,
  ListLayout,
  SearchField,
  useFilter,
  Virtualizer
} from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from './list-page.module.css'

export interface ListPageRow {
  readonly id: string
  readonly name: string
  readonly icon: ReactNode
  /** What it is about, in a line under the name. */
  readonly about?: string
  /** What stands at the end of the row, such as a date. */
  readonly end?: string
}

export interface ListPageProps {
  readonly title: string
  readonly rows: readonly ListPageRow[]
  /** Whether a row has room for what it is about. */
  readonly isTall?: boolean
  /** What the search looks through, such as "Find by name". */
  readonly find: string
  /** What stands there when there is no row at all, with the way to begin. */
  readonly empty: ReactNode
  /** What is said when no row has what is typed. */
  readonly noMatch: string
  /** Adds a row to the list. */
  readonly action: ReactNode
  readonly onOpen: (id: string) => void
}

/**
 * All of a list, however long it is. The search has the focus, the arrow keys move through what it leaves, and Return
 * opens the row they are at, or the first one that the search found. Only the rows in sight are drawn.
 */
export const ListPage: FC<ListPageProps> = ({ title, rows, isTall = false, find, empty, noMatch, action, onOpen }) => {
  const { contains } = useFilter({ sensitivity: 'base' })
  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)

  // In the next frame, after a menu that closes, or a press on a row of the contents, has taken the focus.
  useEffect(() => {
    const frame = requestAnimationFrame(() => search.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [])

  /** Return in the search needs no arrow key before it. A row that the keys have reached is opened by the list. */
  const openFirst = (event: KeyboardEvent) => {
    const input = search.current
    if (
      event.key !== 'Enter' ||
      event.nativeEvent.isComposing ||
      !input?.value ||
      input.getAttribute('aria-activedescendant')
    ) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const first = rows.find(({ name }) => contains(name, input.value))
    if (first) {
      onOpen(first.id)
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
        {rows.length > 0 && action}
      </header>
      {rows.length === 0 ? (
        empty
      ) : (
        <Autocomplete
          filter={contains}
          onInputChange={() => {
            if (list.current) {
              list.current.scrollTop = 0
            }
          }}
        >
          <div className={styles.search} onKeyDownCapture={openFirst}>
            <SearchField aria-label={find} className={styles.field}>
              <Icon name="find" />
              <Input ref={search} placeholder={find} className={styles.find} />
            </SearchField>
          </div>
          <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: isTall ? 48 : 36 }}>
            <ListBox
              ref={list}
              aria-label={title}
              items={rows}
              className={styles.list}
              onAction={(id) => onOpen(String(id))}
              renderEmptyState={() => <p className={styles.nothing}>{noMatch}</p>}
            >
              {({ name, icon, about, end }) => (
                <ListBoxItem textValue={name} className={styles.row}>
                  {icon}
                  <span className={styles.words}>
                    <span className={styles.name}>{name}</span>
                    {about && <span className={styles.about}>{about}</span>}
                  </span>
                  {end && <span className={styles.end}>{end}</span>}
                </ListBoxItem>
              )}
            </ListBox>
          </Virtualizer>
        </Autocomplete>
      )}
    </div>
  )
}
