import { type FC, useEffect, useRef } from 'react'

import styles from '../results/search-dialog.module.css'
import { Found } from './found'
import { allWords, type Group, type Row } from './group'
import { type SearchKind, searchKinds } from './kinds'

/** A group with the rows that are drawn of it. */
export interface ShownGroup extends Group {
  readonly rows: readonly Row[]
}

export interface FoundRowsProps {
  /** Its rows have this id with their number, so that the field can name the chosen one. */
  readonly id: string
  readonly kind: SearchKind
  readonly shown: readonly ShownGroup[]
  /** Which row is chosen, from the top. */
  readonly at: number
  readonly onChoose: (at: number) => void
  readonly onOpen: (row: Row) => void
}

/** What was found, in groups when everything is looked for. */
export const FoundRows: FC<FoundRowsProps> = ({ id: listId, kind, shown, at, onChoose, onOpen }) => {
  const list = useRef<HTMLDivElement>(null)
  const rows = shown.flatMap(({ rows }) => rows)
  const chosenId = rows.at(at)?.id
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView?.({ block: 'nearest' })
  }, [at, chosenId])
  return (
    <div
      ref={list}
      id={listId}
      role="listbox"
      aria-label={searchKinds[kind].name}
      data-kind={kind}
      className={styles.rows}
    >
      {shown.map((group) => (
        <div key={group.kind} role="group" aria-label={group.name} data-kind={group.kind}>
          {kind === 'all' && (
            <div aria-hidden className={styles.heading}>
              {group.name}
            </div>
          )}
          {group.rows.map((row) => {
            const index = rows.indexOf(row)
            return (
              <div
                key={row.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === at}
                className={styles.row}
                // The focus stays in the field.
                onMouseDown={(event) => event.preventDefault()}
                // Only when the pointer moves, and not when the rows do under it.
                onPointerMove={() => index !== at && onChoose(index)}
                onClick={() => onOpen(row)}
              >
                {'all' in row ? <span className={styles.all}>{allWords(group)}</span> : <Found result={row} />}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
