import type { FC } from 'react'

import { Banner, type ResizeHandleProps } from '@components/controls'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { TourStep } from '@ipc/types/tour-step'
import { useWriting, type Writings } from '@records/item'
import { errorWords } from '@records/words'
import styles from './tour.module.css'
import { TourView } from './tour-view'

export interface TourPageProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  /** The step that the person is at, from 1, and 0 for the full picture. */
  readonly at: number
  readonly onGo: (step: number) => void
  /** How wide the steps are beside the code. */
  readonly width: Pick<ResizeHandleProps, 'size' | 'first' | 'least' | 'most' | 'onChange'>
}

/** A tour of code: its steps, one of them open, beside the lines that this is about. */
export const TourPage: FC<TourPageProps> = ({ place, writings, at, onGo, width }) => {
  const { writing, failure, onRetry } = useWriting(place, writings)
  const content = writing?.draft.content
  // One has code to lead through only in a project.
  if (place.projectId === null || (content && content.kind !== 'tour')) {
    return null
  }
  const project = { workspaceId: place.workspaceId, projectId: place.projectId }
  const change = (step: number, changed: Partial<TourStep>) => {
    const { draft } = writings.all().get(place.id) ?? writing!
    if (draft.content.kind === 'tour') {
      const steps = draft.content.steps.map((one, at) => (at === step - 1 ? { ...one, ...changed } : one))
      writings.change(place.id, { ...draft, content: { ...draft.content, steps } })
    }
  }
  return (
    <article className={styles.page}>
      {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
      {writing && content && (
        <TourView
          title={writing.draft.title}
          tour={content}
          project={project}
          // An app can take steps away meanwhile.
          at={Math.min(at, content.steps.length)}
          onGo={onGo}
          onChange={change}
          width={width}
        />
      )}
    </article>
  )
}
