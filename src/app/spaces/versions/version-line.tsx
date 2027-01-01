import type { FC } from 'react'

import { Banner } from '@components/controls'
import { LookingLine, NewsLine } from '@features/versions'
import type { OneDocument } from '@ipc/types/one-document'
import { useDocumentComments } from '@records/document-comment'
import type { Writings } from '@records/item'
import { type Looking, newsIn, useChangedApart, useVersions, useVersionTask } from '@records/version'
import { errorWords } from '@records/words'

export interface VersionLineProps {
  readonly document: OneDocument
  readonly writings: Writings
  readonly now: Date
  readonly looking?: Looking
  readonly onLook: (looking?: Looking) => void
}

/** Above the text of a document: what is new in it, or the version that is on screen in its place. */
export const VersionLine: FC<VersionLineProps> = ({ document, writings, now, looking, onLook }) => {
  const { data: list } = useVersions(document)
  const { mutate, isPending, error, reset } = useVersionTask(document, writings)
  const { data: comments = [] } = useDocumentComments(document)
  const versions = list?.versions ?? []
  const isBeyond = useChangedApart(document, versions, comments) !== undefined
  const news = newsIn(versions)
  const see = () => news && mutate({ do: 'see', number: news.last.number })
  const goBackTo = (number: number) => mutate({ do: 'go back', number }, { onSuccess: () => onLook() })
  return (
    <>
      {looking ? (
        <LookingLine
          {...{ versions, looking, now, onLook }}
          isBusy={isPending}
          onGoBack={() => goBackTo(looking.number)}
          onClose={() => {
            onLook()
            // Whoever looked at the last one knows what is new.
            if (news && looking.number >= news.last.number) {
              see()
            }
          }}
        />
      ) : (
        news && (
          <NewsLine
            {...{ document, news, isBeyond }}
            isBusy={isPending}
            onSee={() => onLook({ number: news.last.number, beside: news.known.number, areSides: false })}
            onGoBack={() => goBackTo(news.known.number)}
            onDismiss={see}
          />
        )
      )}
      {error && <Banner onDismiss={reset}>{errorWords(error)}</Banner>}
    </>
  )
}
