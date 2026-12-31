import { type FC, useMemo } from 'react'

import { Banner } from '@components/controls'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useWriting, type Writings } from '@records/item'
import { errorWords } from '@records/words'
import { pinnedLinks } from './pinned-links'
import { Stage, type StageProps } from './stage'
import type { StillRightProps } from './still-right'
import styles from './tour-page.module.css'

export interface TourPageProps extends Pick<StageProps, 'at' | 'onGo' | 'onOpenPull' | 'onEnd'> {
  readonly place: ItemOfPlace
  readonly writings: Writings
}

/** A tour of code: what each of its steps says, large, and the lines that this is about. */
export const TourPage: FC<TourPageProps> = ({ place, writings, at, onGo, onOpenPull, onEnd }) => {
  const { writing, failure, onRetry } = useWriting(place, writings)
  const content = writing?.draft.content
  const { workspaceId, projectId } = place
  const project = useMemo(() => projectId && { workspaceId, projectId }, [projectId, workspaceId])
  // One has code to lead through only in a project.
  if (!project || (content && content.kind !== 'tour')) {
    return null
  }
  const change = (step: number, changed: Parameters<StillRightProps['onStillRight']>[0]) => {
    const { draft } = writings.all().get(place.id) ?? writing!
    if (draft.content.kind === 'tour') {
      const steps = draft.content.steps.map((one, at) =>
        at === step - 1 && one.code
          ? { ...one, text: pinnedLinks(one.text, one.code), code: { ...one.code, ...changed } }
          : one
      )
      writings.change(place.id, { ...draft, content: { ...draft.content, steps } })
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
          onGo={onGo}
          onStillRight={(changed) => change(step, changed)}
          onOpenPull={onOpenPull}
          onEnd={onEnd}
        />
      )}
    </article>
  )
}
