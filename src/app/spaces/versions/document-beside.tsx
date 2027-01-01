import type { FC } from 'react'

import { DocumentPanel, type PanelTab } from '@features/versions'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useDocumentComments } from '@records/document-comment'
import type { Writings } from '@records/item'
import type { Looking } from '@records/version'
import { DocumentComments } from './document-comments'
import { DocumentVersions } from './document-versions'
import type { CommentState } from './use-comment-state'

export interface DocumentBesideProps {
  readonly document: ItemOfPlace
  readonly hasNewVersion: boolean
  readonly writings: Writings
  readonly now: Date
  readonly tab: PanelTab
  readonly onTab: (tab: PanelTab) => void
  readonly comments: CommentState
  readonly looking?: Looking
  readonly onLook: (looking: Looking) => void
  readonly onHide: () => void
}

/** The panel with the comments and the versions of a document. */
export const DocumentBeside: FC<DocumentBesideProps> = (props) => {
  const { document, hasNewVersion, writings, now, tab, onTab, comments, looking, onLook, onHide } = props
  const { data: said } = useDocumentComments(document)
  return (
    <DocumentPanel
      {...{ tab, onTab, hasNewVersion, onHide }}
      open={said?.filter(({ isClosed }) => !isClosed).length ?? 0}
      onComment={() => {
        comments.draft(document.id, { words: null, text: comments.drafts.get(document.id)?.text ?? '' })
        onTab('comments')
      }}
    >
      {tab === 'comments' ? (
        <DocumentComments {...{ document, writings, now }} state={comments} />
      ) : (
        <DocumentVersions {...{ document, writings, now, looking, onLook }} />
      )}
    </DocumentPanel>
  )
}
