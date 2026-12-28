import { type FC, useId, useRef, useState } from 'react'
import { useFilter } from 'react-aria-components'

import { Dialog, IconButton } from '@components/controls'
import { actions, fixed, groups, isChanged, removeChord, resetAction, useKeymap } from '@components/keymap'
import { FindKeys } from './find-keys'
import styles from './keymap-dialog.module.css'
import { ResetAll } from './reset-all'
import { addId, FIND, Row } from './row'
import { useAsking } from './use-asking'

export interface KeymapDialogProps {
  readonly onClose: () => void
}

/** All that can be done by keys, with the way to other keys for each. */
export const KeymapDialog: FC<KeymapDialogProps> = ({ onClose }) => {
  const keymap = useKeymap()
  const { contains } = useFilter({ sensitivity: 'base' })
  const [sought, setSought] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const headings = useId()
  const { asking, recordedId, record, end, give, stop } = useAsking(setSought)
  const words = sought.trim()
  const fits = (group: string, name: string, keys: readonly string[]) =>
    keys.includes(words) || contains(name, words) || contains(group, words)
  const shown = groups.flatMap(({ name }) => {
    const rows = [...actions.values()].filter(
      ({ id, group, name: action }) => group === name && fits(name, action, keymap.get(id)!)
    )
    return rows.length > 0 ? [{ name, rows }] : []
  })
  const fixedRows = fixed.filter(({ name, keys }) => fits('Always the same', name, [keys]))
  const changed = [...actions.keys()].filter(isChanged).length

  return (
    <Dialog title="Keyboard shortcuts" leave="Done" isWide onClose={onClose}>
      <p className={styles.about}>
        These are the keys of IntelliJ on a Mac, wherever it does the same. Yours take their place.
      </p>
      <div className={styles.top}>
        <FindKeys
          sought={sought}
          onSought={(text) => {
            setSought(text)
            list.current?.scrollTo?.(0, 0)
          }}
        />
        <IconButton
          id={addId(FIND)}
          icon="keyboard"
          label="Find by pressing keys"
          aria-pressed={recordedId === FIND}
          onPress={() => record(FIND)}
        />
        <span role="status" className={styles.asked}>
          {recordedId === FIND && 'Press the keys…'}
        </span>
        {changed > 0 && <ResetAll changed={changed} onReset={stop} />}
      </div>
      <div ref={list} className={styles.list}>
        {shown.map(({ name, rows }, index) => (
          <section key={name} aria-labelledby={`${headings}-${index}`}>
            <h3 id={`${headings}-${index}`} className={styles.heading}>
              {name}
            </h3>
            <ul className={styles.rows}>
              {rows.map((action) => (
                <Row
                  key={action.id}
                  action={action}
                  keys={keymap.get(action.id)!}
                  asking={asking?.id === action.id ? asking : undefined}
                  onAdd={() => record(action.id)}
                  onRemove={(chord) => {
                    removeChord(action.id, chord)
                    end(action.id)
                  }}
                  onReset={() => {
                    resetAction(action.id)
                    end(action.id)
                  }}
                  onTake={(chord) => give(action.id, chord)}
                  onCancel={() => end(action.id)}
                />
              ))}
            </ul>
          </section>
        ))}
        {fixedRows.length > 0 && (
          <section aria-labelledby={`${headings}-fixed`}>
            <h3 id={`${headings}-fixed`} className={styles.heading}>
              Always the same
            </h3>
            <ul className={styles.rows}>
              {fixedRows.map(({ name, keys }) => (
                <li key={name} className={styles.row}>
                  <span className={styles.name}>{name}</span>
                  <kbd className={styles.fixed}>{keys}</kbd>
                </li>
              ))}
            </ul>
          </section>
        )}
        {shown.length + fixedRows.length === 0 && (
          <p className={styles.nothing}>Nothing has this name, and nothing is done by these keys.</p>
        )}
      </div>
    </Dialog>
  )
}
