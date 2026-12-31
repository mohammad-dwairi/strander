import { type FC, use, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, Modal, ModalOverlay } from 'react-aria-components'

import { showOnPaper } from '@components/appearance'
import { fileOf, type Live, LiveContext } from '@components/links'
import { MarkdownTree, ownLinksIn, Source, useTree } from '@components/markdown'
import { useMakeCopy } from '../made'
import { CopiedPart } from './copied-part'
import { CopyForm } from './copy-form'
import styles from './copy-view.module.css'
import type { Format } from './formats'
import { frameLook } from './frame-look'

const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

export interface CopyViewProps {
  readonly title: string
  readonly text: string
  readonly onClose: () => void
}

/**
 * A copy of a document for others, as they will see it: on light ground, with what it shows as that is now, and the day
 * beside it. The person says what goes with it before anything is saved, and files stay here unless they say so.
 */
export const CopyView: FC<CopyViewProps> = ({ title, text, onClose }) => {
  const tree = useTree(text)
  const parts = useMemo(() => {
    const all = typeof tree === 'string' ? [] : ownLinksIn(tree).alone
    return [...new Map(all.map((part) => [part.href, part])).values()]
  }, [tree])
  /** What the person said of a part, by its address. Of the others, everything goes with it but files. */
  const [said, setSaid] = useState<ReadonlyMap<string, boolean>>(new Map())
  /** How high each page of HTML is. Nobody but the person can see where one ends, because it is sealed. */
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map())
  const [format, setFormat] = useState<Format>('web')
  const [look] = useState(frameLook)
  const sheet = useRef<HTMLElement>(null)
  const [date] = useState(() => day.format(new Date()))
  const { make, isPending, error } = useMakeCopy(sheet, { title, text, tree, date })
  const isIn = (href: string) => said.get(href) ?? fileOf(href) === undefined
  const live = use(LiveContext)
  const names = live?.names
  const ask = live?.ask
  const drawn: Live | undefined = live && {
    ...live,
    // Nobody can follow a link to Strander in a copy, so it is only its words. One of the web says its whole address.
    names: new Map(),
    openWeb: undefined,
    draw: (part) =>
      part.as ? (
        live.draw(part)
      ) : isIn(part.href) ? (
        <CopiedPart
          href={part.href}
          date={date}
          height={heights.get(part.href) ?? 600}
          onHeight={(height) => setHeights(new Map(heights).set(part.href, height))}
        >
          {live.draw(part)}
        </CopiedPart>
      ) : (
        <></>
      )
  }

  useEffect(() => showOnPaper(), [])
  useEffect(() => {
    const root = document.documentElement
    root.toggleAttribute('data-copying', true)
    return () => void root.toggleAttribute('data-copying', false)
  }, [])
  useEffect(() => ask?.(parts.map(({ href }) => href).filter((href) => fileOf(href) === undefined)), [ask, parts])

  const save = async () => {
    if (await make(format)) {
      onClose()
    }
  }

  return (
    <ModalOverlay
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose()
        }
      }}
      className={styles.overlay}
    >
      <Modal className={styles.modal}>
        <Dialog className={styles.dialog}>
          <CopyForm
            format={format}
            onFormat={setFormat}
            parts={parts.map(({ href, words }) => {
              const { icon, about } = live?.tell?.(href) ?? {}
              const stays = fileOf(href) !== undefined && !isIn(href)
              return {
                href,
                name: names?.get(href) ?? words,
                icon,
                about: stays ? 'This file stays here until you choose it' : about,
                isIn: isIn(href)
              }
            })}
            onIn={(href, isIn) => setSaid(new Map(said).set(href, isIn))}
            error={error}
            isPending={isPending}
            isWaiting={tree === 'waiting'}
            isRefused={tree === 'refused'}
            onSave={() => {
              // The mutation has the reason of a failure.
              if (!isPending) {
                void save().catch(() => {})
              }
            }}
            onClose={onClose}
            look={look}
          />
          <div
            tabIndex={0}
            role="region"
            aria-label="The copy"
            style={{ background: look['--bg-desk'] }}
            className={styles.desk}
          >
            <article ref={sheet} data-on-paper={format === 'pdf' || undefined} className={styles.sheet}>
              <h1 className={styles.heading}>{title}</h1>
              <LiveContext value={drawn}>
                {tree === 'refused' ? (
                  <Source text={text} />
                ) : (
                  <MarkdownTree tree={tree === 'waiting' ? undefined : tree} level={2} isUnfolded={format === 'pdf'} />
                )}
              </LiveContext>
            </article>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}
