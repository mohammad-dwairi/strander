import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { type FC, use } from 'react'

import { FileLinksContext, fileOf } from '@components/links'
import { linkAt, setLink } from '../commands'
import { aimLink, isAiming } from '../links'
import { hasFocus } from '../plugins'
import { Bar } from './bar'
import { Tool } from './tool'

interface AimBarProps {
  readonly view: EditorView
  readonly state: EditorState
  readonly run: (command: Command) => void
}

/** What can be done with words that lead to the code beside the text, while the cursor is in them. */
export const AimBar: FC<AimBarProps> = ({ view, state, run }) => {
  const aim = use(FileLinksContext)?.aim
  const link = state.selection.empty ? linkAt(state) : undefined
  if (!aim || !link || !fileOf(link.href) || !hasFocus(state) || isAiming(state)) {
    return null
  }
  return (
    <Bar key={link.from} view={view} from={link.from} label="These words">
      <Tool name="Other lines" icon="tour" isNamed isOn={false} onPress={() => void aimLink(view, aim)} />
      <Tool name="Point at nothing" icon="link-off" isNamed isOn={false} onPress={() => run(setLink(''))} />
    </Bar>
  )
}
