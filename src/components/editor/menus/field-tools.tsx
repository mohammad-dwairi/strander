import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import type { FC, ReactNode } from 'react'
import { ToggleButton, Toolbar } from 'react-aria-components'

import { Icon, type IconName } from '@components/controls'
import { shownKeys } from '@components/keymap'
import { kindAt, linkAt, toggle, turnInto } from '../commands'
import styles from '../editor.module.css'
import { marks } from '../schema'
import { formats } from './format-bar'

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
  const kind = kindAt(state)
  const tool = (
    name: string,
    icon: IconName,
    isOn: boolean,
    onPress: () => void,
    tip: ReactNode,
    isDisabled = false
  ) => (
    <ToggleButton
      key={name}
      aria-label={name}
      preventFocusOnPress
      isDisabled={!view || isDisabled}
      isSelected={isOn}
      onChange={onPress}
      className={styles.format}
    >
      <Icon name={icon} />
      <span aria-hidden className={styles.tip}>
        {tip}
      </span>
    </ToggleButton>
  )
  return (
    <Toolbar aria-label={`Tools of ${label}`} className={styles.tools}>
      <span>{label}</span>
      {formats
        .filter(({ mark }) => mark !== 'strike')
        .map(({ mark, name, icon, action }) =>
          tool(
            name,
            icon,
            empty
              ? marks[mark].isInSet(storedMarks ?? $from.marks()) !== undefined
              : doc.rangeHasMark(from, to, marks[mark]),
            () => run(toggle(mark)),
            <>
              {name} <kbd>{shownKeys(action)}</kbd>
            </>
          )
        )}
      {kinds.map((one) =>
        tool(
          one.name,
          one.icon,
          kind === one.kind,
          () => run(turnInto[kind === one.kind ? 'text' : one.kind]),
          one.name
        )
      )}
      {tool(
        'Link',
        'link',
        link !== undefined,
        onLink,
        <>
          Link <kbd>{shownKeys('link')}</kbd>
        </>,
        empty && !link
      )}
    </Toolbar>
  )
}
