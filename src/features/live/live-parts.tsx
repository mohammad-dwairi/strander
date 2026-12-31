import { type FC, type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { type ChosenLink, fileOf, type Live, LiveContext, recordAt, webAddress } from '@components/links'
import { LinkPicker, nameOfRecord } from '@features/search'
import type { FoundRecord } from '@ipc/types/found-record'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { codebaseName, type FileRoot } from '@records/codebase'
import type { Writings } from '@records/item'
import { useAllLookedUp } from '@records/lookup'
import { useOpenWebPage } from '@records/web-link'
import { toldOf } from './about'
import { LiveFile } from './file'
import { Followed } from './followed'
import { Controls } from './part'
import { LiveRecord } from './record'
import { LiveWeb, NotOpened } from './web'

export interface LivePartsProps {
  /** The item whose text it is. */
  readonly place: ItemOfPlace
  /** Those of its project. */
  readonly roots?: readonly FileRoot[]
  readonly writings: Writings
  readonly onOpen: (record: FoundRecord) => void
  readonly children: ReactNode
}

const NONE: readonly FileRoot[] = []

/** Lets the text of an item show trackers, canvases, projects, other items and files as they are now, and open them. */
export const LiveParts: FC<LivePartsProps> = ({
  place: { workspaceId, projectId, id },
  roots = NONE,
  writings,
  onOpen,
  children
}) => {
  const [asked, setAsked] = useState<readonly string[]>([])
  const [choice, setChoice] = useState<{
    readonly href?: string
    readonly end: (link?: ChosenLink) => void
  }>()
  const { mutate: openWeb, error: notOpened, reset } = useOpenWebPage()
  const ids = asked.map((href) => recordAt(href)!.id)
  const records = useAllLookedUp(workspaceId, ids)
  const now = useRef({ records, asked, onOpen })
  useLayoutEffect(() => {
    now.current = { records, asked, onOpen }
  })
  const ask = useCallback(
    (hrefs: readonly string[]) =>
      setAsked((before) =>
        hrefs.every((href) => before.includes(href)) ? before : [...new Set([...before, ...hrefs])]
      ),
    []
  )
  const live = useMemo<Live>(
    () => ({
      names: new Map(
        asked.flatMap((href, at) => {
          const record = records[at]
          return record === undefined ? [] : [[href, record && nameOfRecord(record)]]
        })
      ),
      ask,
      open: (href) => {
        const { asked, records, onOpen } = now.current
        const record = records[asked.indexOf(href)]
        if (record) {
          onOpen(record)
        }
      },
      openWeb,
      draw: ({ href, words, as }, controls) => {
        const address = webAddress(href)
        if (address) {
          return (
            <Controls value={{ ...controls, href, words, as }}>
              <LiveWeb address={address} />
            </Controls>
          )
        }
        const record = recordAt(href)
        const file = fileOf(href) ?? ''
        return (
          <Controls value={{ ...controls, href, words }}>
            {record ? (
              <LiveRecord
                key={record.id}
                workspaceId={workspaceId}
                projectId={projectId}
                id={record.id}
                href={href}
                words={words}
                writings={writings}
                onOpen={(record) => now.current.onOpen(record)}
              />
            ) : (
              <LiveFile
                key={file}
                file={file}
                words={words}
                // Only a project has any.
                project={{ workspaceId, projectId: projectId! }}
                roots={roots.filter((one) => file.startsWith(`${codebaseName(one)}/`))}
              />
            )}
          </Controls>
        )
      },
      tell: (href) => toldOf(workspaceId, href, records[asked.indexOf(href)]),
      follow: (hrefs, draw) => (
        <Followed workspaceId={workspaceId} hrefs={hrefs}>
          {draw}
        </Followed>
      ),
      choose: (href) =>
        new Promise<ChosenLink | undefined>((resolve) =>
          setChoice({
            href,
            end: (link) => {
              setChoice(undefined)
              resolve(link)
            }
          })
        )
    }),
    [asked, ask, openWeb, projectId, records, roots, workspaceId, writings]
  )
  return (
    <LiveContext value={live}>
      {children}
      {notOpened && <NotOpened error={notOpened} onClose={reset} />}
      {choice && (
        <LinkPicker
          place={{ workspaceId, projectId, id }}
          roots={roots}
          href={choice.href}
          onPick={choice.end}
          onClose={() => choice.end()}
        />
      )}
    </LiveContext>
  )
}
