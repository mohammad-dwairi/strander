import { type FC, type KeyboardEvent, useRef, useState } from 'react'
import { Autocomplete, Input, SearchField, useFilter } from 'react-aria-components'

import { Banner, Dialog } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import type { OnePlace } from '@ipc/types/one-place'
import { type Movable, useMoveElsewhere } from '@records/folder'
import { errorWords } from '@records/words'
import { Consequences } from './consequences'
import styles from './move-to.module.css'
import { Places, type PlacesOfWorkspace } from './places'

export interface PlaceFinderProps {
  readonly what: Movable
  /** The project, or the workspace itself, that it is in. */
  readonly from: OnePlace
  /** Moves it within that. */
  readonly onMove: (to: string | null) => void
  /** Saves what is typed in it, and says whether that is done. */
  readonly onLeave: () => Promise<boolean>
  /** Called once it is in another project or workspace. */
  readonly onMoved: () => void
  readonly onClose: () => void
  /** Every place of each workspace. */
  readonly all: readonly PlacesOfWorkspace[]
  readonly isReading: boolean
  readonly error: CommandError | null
}

/** Finds a place by its name, and moves something there. */
export const PlaceFinder: FC<PlaceFinderProps> = ({
  what,
  from,
  all,
  isReading,
  error,
  onMove,
  onLeave,
  onMoved,
  onClose
}) => {
  const { contains } = useFilter({ sensitivity: 'base' })
  const elsewhere = useMoveElsewhere()
  const [typed, setTyped] = useState('')
  const [chosenId, setChosenId] = useState<string>()
  const [isUnsaved, setUnsaved] = useState(false)
  const [isLeaving, setLeaving] = useState(false)
  const list = useRef<HTMLDivElement>(null)

  const matching = (text: string) =>
    all
      .map(({ workspace, rows }) => ({
        workspace,
        rows: rows.filter(({ path, isHere }) => !text || (!isHere && contains(path, text)))
      }))
      .filter(({ rows }) => rows.length > 0)
  const sought = typed.trim()
  const groups = matching(sought)
  const chosen = groups.flatMap(({ rows }) => rows).find(({ id }) => id === chosenId)
  const nameOf = (id: string) => all.find(({ workspace }) => workspace.id === id)?.workspace

  const isPending = isLeaving || elsewhere.isPending
  const move = async () => {
    if (!chosen || isPending) {
      return
    }
    const { workspaceId, projectId, folderId } = chosen.to
    if (workspaceId === from.workspaceId && projectId === from.projectId) {
      onMove(folderId)
      return onClose()
    }
    elsewhere.reset()
    setLeaving(true)
    const isSaved = await onLeave()
    setLeaving(false)
    setUnsaved(!isSaved)
    if (isSaved) {
      elsewhere.mutate({ ...from, id: what.id, to: chosen.to }, { onSuccess: onMoved })
    }
  }
  /** Return chooses the row that the arrows are at, and moves once that one is chosen. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const at = list.current?.querySelector<HTMLElement>('[data-focused]')
    const id = at?.dataset.key
    if (id && id !== chosenId) {
      setChosenId(id)
    } else {
      void move()
    }
  }
  const problem = isUnsaved
    ? 'What you typed in it is not saved yet, so it was not moved. Try again.'
    : elsewhere.error
      ? errorWords(elsewhere.error)
      : undefined
  return (
    <Dialog
      title={`Move “${what.name}” to`}
      action={chosen && `Move to ${chosen.name}`}
      isPending={isPending}
      problem={problem}
      onSubmit={() => void move()}
      onClose={onClose}
    >
      {error && <Banner>{errorWords(error)}</Banner>}
      <Autocomplete
        onInputChange={(text) => {
          setTyped(text)
          const first = text.trim() && matching(text.trim())[0]?.rows[0]
          setChosenId(first ? first.id : undefined)
        }}
      >
        <SearchField aria-label="Find a place" autoFocus>
          <Input placeholder="Find a place" onKeyDownCapture={onKeyDown} className={styles.find} />
        </SearchField>
        <Places
          ref={list}
          groups={groups}
          chosenId={chosen?.id}
          onChoose={setChosenId}
          isSearched={sought !== ''}
          isReading={isReading}
        />
      </Autocomplete>
      {chosen && (
        <Consequences
          from={from}
          to={chosen.to}
          left={nameOf(from.workspaceId)}
          entered={nameOf(chosen.to.workspaceId)}
        />
      )}
    </Dialog>
  )
}
