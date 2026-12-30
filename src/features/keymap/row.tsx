import type { FC } from 'react'

import { Button, IconButton } from '@components/controls'
import { type Action, type ActionId, type Chord, isChanged } from '@components/keymap'
import styles from './keymap-dialog.module.css'
import { Taken } from './taken'

/** The search, while it waits for keys as an action does. */
export const FIND = 'find-by-keys'

/** What a person does with one action at the moment. */
export interface Asking {
  readonly id: ActionId | typeof FIND
  /** Whether the next keys are waited for. */
  readonly isRecording: boolean
  /** Why the last ones could not be taken. */
  readonly refusal?: string
  /** Keys that something else has, until the person says who gets them. */
  readonly taken?: { readonly chord: Chord; readonly by: readonly Action[] }
  /** What else the keys do that were just added. */
  readonly note?: string
}

export const addId = (id: string) => `add-keys-${id}`

interface RowProps {
  readonly action: Action
  readonly keys: readonly Chord[]
  readonly asking?: Asking
  readonly onAdd: () => void
  readonly onRemove: (chord: Chord) => void
  readonly onReset: () => void
  readonly onTake: (chord: Chord) => void
  readonly onCancel: () => void
}

export const Row: FC<RowProps> = ({ action, keys, asking, onAdd, onRemove, onReset, onTake, onCancel }) => {
  const { id, name } = action
  const { isRecording = false, refusal, taken, note } = asking ?? {}
  return (
    <li>
      <div className={styles.row} data-recording={isRecording || undefined}>
        <span className={styles.name}>
          {name}
          {isChanged(id) && <span role="img" aria-label="Changed by you" className={styles.changed} />}
        </span>
        {keys.map((chord) => (
          <span key={chord} className={styles.chord}>
            <kbd>{chord}</kbd>
            <IconButton icon="close" label={`Remove ${chord} from ${name}`} onPress={() => onRemove(chord)} />
          </span>
        ))}
        {keys.length === 0 && !isRecording && <span className={styles.none}>No keys</span>}
        {isRecording && (
          <>
            <span className={styles.asked}>Press the keys…</span>
            <Button kind="quiet" onPress={onCancel}>
              Cancel
            </Button>
          </>
        )}
        <span className={styles.ways} data-two={isChanged(id) || undefined}>
          {isChanged(id) && <IconButton icon="undo" label={`Reset ${name}`} onPress={onReset} />}
          <IconButton
            id={addId(id)}
            icon="plus"
            label={`Add keys for ${name}`}
            aria-pressed={isRecording}
            onPress={onAdd}
          />
        </span>
      </div>
      <div role="status">
        {(refusal ?? note) && (
          <p className={styles.note} data-refusal={refusal && true}>
            {refusal ?? note}
          </p>
        )}
      </div>
      {taken && <Taken {...taken} onTake={() => onTake(taken.chord)} onCancel={onCancel} />}
    </li>
  )
}
