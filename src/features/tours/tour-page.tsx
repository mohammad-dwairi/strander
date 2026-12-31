import { type FC, useMemo } from 'react'

import { Banner } from '@components/controls'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { Tour } from '@ipc/types/tour'
import { isUnsaved, useWriting, type Writings } from '@records/item'
import { errorWords } from '@records/words'
import { Stage, type StageProps } from './stage'
import styles from './tour-page.module.css'
import { useCodeRoots } from './use-code-roots'
import { type Change, withCode, withStep } from './writing'

export interface TourPageProps extends Pick<
  StageProps,
  'at' | 'onGo' | 'onOpenPull' | 'onEnd' | 'onWrite' | 'openFiles'
> {
  readonly place: ItemOfPlace
  readonly writings: Writings
  /** Whether the person writes it, and does not only read. */
  readonly isWritten: boolean
}

/** A tour of code: what each of its steps says, large, and the lines that this is about. */
export const TourPage: FC<TourPageProps> = ({ place, writings, at, isWritten, ...on }) => {
  const { writing, failure, onRetry } = useWriting(place, writings)
  const content = writing?.draft.content
  const { workspaceId, projectId } = place
  const project = useMemo(() => projectId && { workspaceId, projectId }, [projectId, workspaceId])
  const roots = useCodeRoots(project || undefined)
  // One has code to lead through only in a project.
  if (!project || (content && content.kind !== 'tour')) {
    return null
  }
  const draftNow = () => (writings.all().get(place.id) ?? writing!).draft
  const change = (change: Change<Tour>) => {
    const draft = draftNow()
    if (draft.content.kind === 'tour') {
      const { kind, ...tour } = draft.content
      writings.change(place.id, { ...draft, content: { kind, ...change(tour) } })
    }
  }
  // An app can take steps away meanwhile.
  const step = Math.min(at, content?.steps.length ?? at)
  return (
    <article className={styles.page}>
      {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
      {writing && content && (
        <Stage
          title={writing.draft.title}
          tour={content}
          project={project}
          at={step}
          onStillRight={(changed) =>
            change(withStep(step, (one) => (one.code ? withCode({ ...one.code, ...changed })(one) : one)))
          }
          writing={
            isWritten
              ? { onRename: (title) => writings.change(place.id, { ...draftNow(), title }), onChange: change }
              : undefined
          }
          isSaved={writing.isChanged ? !isUnsaved(writing) : undefined}
          roots={roots}
          {...on}
        />
      )}
    </article>
  )
}
