import { type FC, type KeyboardEvent, useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'

import type { CodePlace } from '@components/code'
import { Banner } from '@components/controls'
import { useKeys } from '@components/keymap'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FoundRecord } from '@ipc/types/found-record'
import type { SearchPlace } from '@records/search'
import { errorWords } from '@records/words'
import type { Target } from '../results'
import styles from '../results/search-dialog.module.css'
import { FoundRows } from './found-rows'
import { countWords, fewOf, type Row } from './group'
import { KindChoice } from './kind-choice'
import { isOfCode, kindsWith, type SearchKind, searchKinds } from './kinds'
import { Preview } from './preview'
import { SearchField } from './search-field'
import { SearchFooter } from './search-footer'
import { useGroups } from './use-groups'

/** How many rows Page Up and Page Down go. */
const PAGE = 8

export interface SearchDialogProps {
  readonly place: SearchPlace
  /** What is looked through, in words, such as the name of the project. */
  readonly placeName: string
  /** The names of the projects by their ids, where all of them are looked through. */
  readonly projectNames?: ReadonlyMap<string, string>
  /** The codebase that is open, with its name. */
  readonly code?: {
    readonly codebase: CodebaseOfProject
    readonly name: string
  }
  readonly kind: SearchKind
  readonly onKind: (kind: SearchKind) => void
  /** What is typed, which is there again the next time. */
  readonly sought: string
  readonly onSought: (sought: string) => void
  /** Opens a file, at a place in it when that was found. */
  readonly onOpenFile: (path: string, place?: CodePlace) => void
  readonly onOpenRecord: (record: FoundRecord) => void
  /** Called when the person leaves with Escape or a press beside it. */
  readonly onClose: () => void
}

/**
 * Finds what was written in Strander, the files of the open codebase by their names, and text in them, while the person
 * types. The focus stays in the field, and the arrows choose a row, as in a menu that is searched. React Aria's own needs
 * all of its rows at once, and these come later.
 */
export const SearchDialog: FC<SearchDialogProps> = ({
  place,
  placeName,
  projectNames,
  code,
  kind,
  onKind,
  sought,
  onSought,
  onOpenFile,
  onOpenRecord,
  onClose
}) => {
  const { ask, nothing } = searchKinds[kind]
  const kinds = kindsWith(code !== undefined)
  const field = useRef<HTMLInputElement>(null)
  const listId = useId()
  const [chosen, setChosen] = useState(0)
  /** Whether the person pressed Return before what they typed was found. */
  const [isAwaited, setAwaited] = useState(false)

  const { groups, error, retry } = useGroups({
    place,
    projectNames,
    codebase: code?.codebase,
    kind,
    sought: sought.trim() && sought
  })
  const isAll = kind === 'all'
  const shown = groups
    .filter(({ results }) => results.length > 0)
    .map((group) => ({ ...group, rows: isAll ? fewOf(group) : group.results }))
  const rows: readonly Row[] = shown.flatMap(({ rows }) => rows)
  const at = Math.min(chosen, rows.length - 1)
  const row = rows.at(at)
  const chosenKind = shown.find(({ rows }) => row && rows.includes(row))?.kind
  const isSettled = groups.every(({ isSettled }) => isSettled)
  // What comes later stands below, so a row stays once everything above it is there.
  const isRowSettled =
    row !== undefined &&
    groups.slice(0, groups.findIndex(({ kind }) => kind === chosenKind) + 1).every(({ isSettled }) => isSettled)
  const target = row && 'opens' in row ? row.opens : undefined

  const change = (kind: SearchKind) => {
    setChosen(0)
    setAwaited(false)
    onKind(kind)
    field.current?.focus()
  }
  const openTarget = (target: Target) =>
    'record' in target ? onOpenRecord(target.record) : onOpenFile(target.path, target.place)
  const open = (row: Row) => ('all' in row ? change(row.all) : openTarget(row.opens))
  const openAwaited = useEffectEvent(() => {
    if (target) {
      openTarget(target)
    }
  })
  useEffect(() => {
    if (isAwaited && isRowSettled) {
      openAwaited()
    }
  }, [isAwaited, isRowSettled])
  const changeTo = (kind: SearchKind) => {
    if (kinds.includes(kind)) {
      change(kind)
    }
  }
  useKeys(
    {
      searchAll: () => changeTo('all'),
      findFile: () => changeTo('files'),
      findInCode: () => changeTo('lines')
    },
    { isInDialog: true }
  )

  useEffect(() => field.current?.select(), [])

  const onKeyDown = (event: KeyboardEvent) => {
    const step = {
      ArrowDown: 1,
      ArrowUp: -1,
      PageDown: PAGE,
      PageUp: -PAGE
    }[event.key]
    // Return ends a word that is put together from several keys, as in Japanese.
    if (event.nativeEvent.isComposing) {
      return
    }
    if (step) {
      event.preventDefault()
      setChosen(Math.max(0, Math.min(at + step, rows.length - 1)))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (row && isRowSettled) {
        open(row)
      } else if (!isSettled) {
        setAwaited(true)
      }
    }
  }

  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <Dialog aria-label="Search" className={styles.dialog}>
          <KindChoice kinds={kinds} kind={kind} onKind={change} />
          <SearchField
            ref={field}
            ask={ask}
            sought={sought}
            onSought={(sought) => {
              setChosen(0)
              setAwaited(false)
              onSought(sought)
            }}
            onKeyDown={onKeyDown}
            listId={listId}
            hasRows={rows.length > 0}
            chosenId={row && `${listId}-${at}`}
            count={isSettled && !isAll && groups[0] ? countWords(groups[0]) : undefined}
          />
          <FoundRows id={listId} kind={kind} shown={shown} at={at} onChoose={setChosen} onOpen={open} />
          {error && (
            <div className={styles.note}>
              <Banner onRetry={retry}>{errorWords(error)}</Banner>
            </div>
          )}
          {groups.length > 0 && isSettled && !error && rows.length === 0 && (
            <p className={styles.nothing}>
              {groups.some(({ isCut }) => isCut)
                ? `${nothing} Only the first 500,000 files were looked through.`
                : nothing}
            </p>
          )}
          {code && kind === 'lines' && target && 'path' in target && (
            <Preview codebase={code.codebase} path={target.path} place={target.place!} />
          )}
          <SearchFooter scope={code && isOfCode(kind) ? code.name : placeName} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
