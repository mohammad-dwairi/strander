import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import type { FC } from 'react'
import { Toolbar } from 'react-aria-components'

import { kindAt, linkAt, toggle, turnInto } from '../commands'
import styles from '../editor.module.css'
import { marks } from '../schema'
import { formats } from './format-bar'
import { Tool } from './tool'

interface FieldToolsProps {
  readonly label: string
  /** Nothing until it is there. */
  readonly view?: EditorView | null
  readonly state: EditorState
  readonly run: (command: Command) => void
  /** Asks for the address of the words that are selected. */
  readonly onLink: () => void
}

const kinds = [
  { kind: 'bullets', name: 'Bulleted list', icon: 'bullets' },
  { kind: 'tasks', name: 'Task list', icon: 'task' }
] as const

/** The label of a field with what can be done with its words, always in sight. */
export const FieldTools: FC<FieldToolsProps> = ({ label, view, state, run, onLink }) => {
  const { selection, doc, storedMarks } = state
  const { from, to, empty, $from } = selection
  const link = linkAt(state)
  const now = kindAt(state)
  const isWaiting = !view
  return (
    <Toolbar aria-label={`Tools of ${label}`} className={styles.tools}>
      <span>{label}</span>
      {formats
        .filter(({ mark }) => mark !== 'strike')
        .map(({ mark, name, icon, action }) => (
          <Tool
            key={mark}
            name={name}
            icon={icon}
            keysOf={action}
            isOn={
              empty
                ? marks[mark].isInSet(storedMarks ?? $from.marks()) !== undefined
                : doc.rangeHasMark(from, to, marks[mark])
            }
            isDisabled={isWaiting}
            onPress={() => run(toggle(mark))}
          />
        ))}
      {kinds.map(({ kind, name, icon }) => (
        <Tool
          key={kind}
          name={name}
          icon={icon}
          isOn={now === kind}
          isDisabled={isWaiting}
          onPress={() => run(turnInto[now === kind ? 'text' : kind])}
        />
      ))}
      <Tool
        name="Link"
        icon="link"
        keysOf="link"
        isOn={link !== undefined}
        isDisabled={isWaiting || (empty && !link)}
        onPress={onLink}
      />
    </Toolbar>
  )
}
