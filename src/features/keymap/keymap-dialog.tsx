import { type FC, useId, useRef, useState } from 'react'
import { useFilter } from 'react-aria-components'

import { Dialog } from '@components/controls'
import { actions, fixed, groups, isChanged, removeChord, resetAction, useKeymap } from '@components/keymap'
import { FindKeys } from './find-keys'
import { GroupList } from './group-list'
import styles from './keymap-dialog.module.css'
import { ResetAll } from './reset-all'
import { FIND, Row } from './row'
import { useAsking } from './use-asking'

/** What nobody can change is a group too, the last one. */
const FIXED = 'Always the same'

const names = [...groups.map(({ name }) => name), FIXED]

export interface KeymapDialogProps {
  readonly onClose: () => void
}

/** All that can be done by keys, with the way to other keys for each. */
export const KeymapDialog: FC<KeymapDialogProps> = ({ onClose }) => {
  const keymap = useKeymap()
  const { contains } = useFilter({ sensitivity: 'base' })
  const [sought, setSought] = useState('')
  const [group, setGroup] = useState(names[0])
  const list = useRef<HTMLDivElement>(null)
  const headings = useId()
  const { asking, recordedId, record, end, give, stop } = useAsking(setSought)
  const words = sought.trim()
  /** What is looked for is found in every group. */
  const fits = (of: string, name: string, keys: readonly string[]) =>
    words ? keys.includes(words) || contains(name, words) || contains(of, words) : of === group
  const shown = groups.flatMap(({ name }) => {
    const rows = [...actions.values()].filter(
      ({ id, group, name: action }) => group === name && fits(name, action, keymap.get(id)!)
    )
    return rows.length > 0 ? [{ name, rows }] : []
  })
  const fixedRows = fixed.filter(({ name, keys }) => fits(FIXED, name, [keys]))
  const changed = [...actions.keys()].filter(isChanged).length

  const toTop = () => list.current?.scrollTo?.(0, 0)

  return (
    <Dialog
      title="Keyboard shortcuts"
      leave="Done"
      isWide="most"
      about="These are the keys of IntelliJ on a Mac, wherever it does the same. Yours take their place."
      end={changed > 0 && <ResetAll changed={changed} onReset={stop} />}
      onClose={onClose}
    >
      <FindKeys
        sought={sought}
        isRecording={recordedId === FIND}
        onSought={(text) => {
          setSought(text)
          toTop()
        }}
        onRecord={() => record(FIND)}
      />
      <div className={styles.both}>
        <GroupList
          names={names}
          shown={words ? undefined : group}
          onShow={(name) => {
            setSought('')
            setGroup(name)
            toTop()
          }}
        />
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
                {FIXED}
              </h3>
              <ul className={styles.rows}>
                {fixedRows.map(({ name, keys }) => (
                  <li key={name} className={styles.row}>
                    <span className={styles.name}>{name}</span>
                    <kbd className={styles.chord}>{keys}</kbd>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {shown.length + fixedRows.length === 0 && (
            <p className={styles.nothing}>Nothing is called “{words}”, and no keys are either.</p>
          )}
        </div>
      </div>
    </Dialog>
  )
}
