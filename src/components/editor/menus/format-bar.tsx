import { type Command, type EditorState, TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { type FC, useEffect, useEffectEvent, useState } from 'react'
import { ToggleButton } from 'react-aria-components'

import { Icon, type IconName } from '@components/controls'
import { type ActionId, actionIn, shownKeys } from '@components/keymap'
import { linkAt, setLink, toggle, turnInto } from '../commands'
import styles from '../editor.module.css'
import type { Level } from '../kinds'
import { chooseLink, liveIn } from '../links'
import { hasFocus } from '../plugins'
import { marks } from '../schema'
import { focusText } from '../view'
import { Address } from './address'
import { Bar } from './bar'
import { TurnMenu } from './turn-menu'

export const formats = [
  { mark: 'strong', name: 'Bold', icon: 'bold', action: 'bold' },
  { mark: 'emphasis', name: 'Italic', icon: 'italic', action: 'italic' },
  {
    mark: 'strike',
    name: 'Strikethrough',
    icon: 'strike',
    action: 'strikethrough'
  },
  { mark: 'code', name: 'Code', icon: 'code', action: 'inlineCode' }
] as const satisfies readonly {
  mark: keyof typeof marks
  name: string
  icon: IconName
  action: ActionId
}[]

export interface FormatBarProps {
  readonly view: EditorView
  readonly state: EditorState
  readonly level: Level
  /** Whether the address of a link is asked for. */
  readonly isLinking: boolean
  readonly onLinking: (isLinking: boolean) => void
  /** Whether it stays away but for that address, because the tools are in sight elsewhere. */
  readonly isQuiet?: boolean
}

/** The link that is selected or has the cursor, and whether words are selected. Neither is there in code. */
const wordsIn = (state: EditorState) => {
  const { selection } = state
  const isText = selection instanceof TextSelection && !selection.$from.parent.type.spec.code
  return { link: isText ? linkAt(state) : undefined, hasWords: isText && !selection.empty }
}

/** What can be done with the words that are selected, above them. The keys of a link open its address at once. */
export const FormatBar: FC<FormatBarProps> = ({ view, state, level, isLinking, onLinking, isQuiet }) => {
  const isPressed = useSelecting(view, () => onLinking(true))
  const [isTurning, setTurning] = useState(false)
  const { selection } = state
  const { link, hasWords } = wordsIn(state)

  const run = (command: Command) => {
    command(view.state, view.dispatch)
    view.focus()
  }
  const from = link && selection.empty ? link.from : selection.from
  const canLink = hasWords || link !== undefined
  if (isLinking && canLink) {
    return (
      <Bar view={view} from={from} label="Link">
        <Address
          href={link?.href ?? ''}
          onDone={(href) => {
            onLinking(false)
            if (href !== undefined) {
              run(setLink(href))
            } else {
              view.focus()
            }
          }}
        />
      </Bar>
    )
  }
  // While the pointer still selects, a bar would be in its way. Its own menu has the focus while it is open.
  const isInUse = hasWords && !isPressed && (hasFocus(state) || isTurning)
  if (isQuiet || !isInUse) {
    return null
  }
  return (
    <Bar key={from} view={view} from={from} label="Format">
      {formats.map(({ mark, name, icon, action }) => (
        <ToggleButton
          key={mark}
          aria-label={name}
          preventFocusOnPress
          isSelected={state.doc.rangeHasMark(selection.from, selection.to, marks[mark])}
          onChange={() => run(toggle(mark))}
          className={styles.format}
        >
          <Icon name={icon} />
          <span aria-hidden className={styles.tip}>
            {name} <kbd>{shownKeys(action)}</kbd>
          </span>
        </ToggleButton>
      ))}
      <ToggleButton
        aria-label="Link"
        preventFocusOnPress
        isSelected={link !== undefined}
        onChange={() => (liveIn(state) ? void chooseLink(view) : onLinking(true))}
        className={styles.format}
      >
        <Icon name="link" />
        <span aria-hidden className={styles.tip}>
          Link <kbd>{shownKeys('link')}</kbd>
        </span>
      </ToggleButton>
      <TurnMenu
        state={state}
        level={level}
        isOpen={isTurning}
        onOpenChange={(isOpen) => {
          setTurning(isOpen)
          if (!isOpen) {
            focusText(view)
          }
        }}
        onChoose={(id) => run(turnInto[id])}
      />
    </Bar>
  )
}

/** Whether the pointer selects words now. The keys of a link ask for its address. */
const useSelecting = (view: EditorView, onLink: () => void) => {
  const [isPressed, setPressed] = useState(false)
  const link = useEffectEvent(onLink)
  useEffect(() => {
    const down = (event: globalThis.MouseEvent) => setPressed(view.dom.contains(event.target as Node))
    const up = () => setPressed(false)
    const onKey = (event: KeyboardEvent) => {
      if (actionIn('text', event) !== 'link') {
        return
      }
      event.preventDefault()
      if (liveIn(view.state)) {
        void chooseLink(view)
      } else {
        link()
      }
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('mouseup', up)
    view.dom.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('mouseup', up)
      view.dom.removeEventListener('keydown', onKey)
    }
  }, [view])
  return isPressed
}
