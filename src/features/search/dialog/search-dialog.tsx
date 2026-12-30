import { type FC, type KeyboardEvent, useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'

import type { CodePlace } from '@components/code'
import { useKeys } from '@components/keymap'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FoundRecord } from '@ipc/types/found-record'
import type { Workspace } from '@ipc/types/workspace'
import type { SearchPlace } from '@records/search'
import type { Target } from '../results'
import styles from '../results/search-dialog.module.css'
import { FoundNothing } from './found-nothing'
import { FoundRows } from './found-rows'
import { countWords, type Row } from './group'
import { KindChoice } from './kind-choice'
import { isOfCode, kindsWith, type SearchKind, searchKinds } from './kinds'
import { Preview } from './preview'
import { canOpenBeside, rowsOf } from './rows-of'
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
  /** The workspaces beside this one, which the search leads to by their names. */
  readonly otherWorkspaces: readonly Workspace[]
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
  /** Goes to another workspace, in a window of its own when that is asked for. */
  readonly onOpenWorkspace: (id: string, isInNew: boolean) => void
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
  otherWorkspaces,
  code,
  kind,
  onKind,
  sought,
  onSought,
  onOpenFile,
  onOpenRecord,
  onOpenWorkspace,
  onClose
}) => {
  const { ask, nothing } = searchKinds[kind]
  const scope = code && isOfCode(kind) ? code.name : placeName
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
    otherWorkspaces,
    kind,
    sought: sought.trim() && sought
  })
  const isAll = kind === 'all'
  const { shown, count, at, row, isRowSettled, target } = rowsOf(groups, isAll, chosen)
  const isSettled = groups.every(({ isSettled }) => isSettled)

  const change = (kind: SearchKind) => {
    setChosen(0)
    setAwaited(false)
    onKind(kind)
    field.current?.focus()
  }
  const openTarget = (target: Target, isInNew = false) => {
    if ('workspaceId' in target) {
      return onOpenWorkspace(target.workspaceId, isInNew)
    }
    return 'record' in target ? onOpenRecord(target.record) : onOpenFile(target.path, target.place)
  }
  const open = (row: Row, isInNew?: boolean) => ('all' in row ? change(row.all) : openTarget(row.opens, isInNew))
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
      setChosen(Math.max(0, Math.min(at + step, count - 1)))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (row && isRowSettled) {
        open(row, event.metaKey || event.ctrlKey)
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
            hasRows={count > 0}
            chosenId={row && `${listId}-${at}`}
            count={isSettled && !isAll && groups[0] ? countWords(groups[0]) : undefined}
          />
          <KindChoice kinds={kinds} kind={kind} onKind={change} />
          <FoundRows id={listId} kind={kind} shown={shown} at={at} onChoose={setChosen} onOpen={open} />
          <FoundNothing
            groups={groups}
            isSettled={isSettled}
            count={count}
            nothing={nothing(scope, sought.trim())}
            error={error}
            onRetry={retry}
          />
          {code && kind === 'lines' && target && 'path' in target && (
            <Preview codebase={code.codebase} path={target.path} place={target.place!} />
          )}
          <SearchFooter scope={scope} isWorkspace={canOpenBeside(target, otherWorkspaces)} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
