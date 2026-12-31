import type { EditorView } from 'prosemirror-view'
import { type FC, use } from 'react'

import { FileLinksContext, fileOf } from '@components/links'
import { aimLink } from '../links'
import { Tool } from './tool'

interface AimToolProps {
  readonly view: EditorView
  /** Where the words lead now. */
  readonly link?: string
}

/** Joins the selected words to lines of the code beside the text, where there is some. */
export const AimTool: FC<AimToolProps> = ({ view, link }) => {
  const aim = use(FileLinksContext)?.aim
  return (
    aim && (
      <Tool
        name="Point at code"
        icon="tour"
        isNamed
        isOn={fileOf(link) !== undefined}
        onPress={() => void aimLink(view, aim)}
      />
    )
  )
}
