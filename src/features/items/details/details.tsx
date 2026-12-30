import type { FC, ReactNode } from 'react'

import { Banner, IconButton } from '@components/controls'
import type { ItemSummary } from '@ipc/types/item-summary'
import { useChangeLink } from '@records/item'
import { errorWords } from '@records/words'
import { LinkPicker } from '../link-picker'
import styles from './details.module.css'
import { LinkedItems } from './linked-items'

export interface DetailsProps {
  readonly workspaceId: string
  /** Nothing for the workspace itself. */
  readonly projectId: string | null
  readonly item: ItemSummary
  readonly items: readonly ItemSummary[]
  readonly onOpen: (id: string) => void
  readonly onHide: () => void
  /** What else is known of it, which is no item itself. */
  readonly children?: ReactNode
}

/** What the open item is linked to, both ways. */
export const Details: FC<DetailsProps> = ({ workspaceId, projectId, item, items, onOpen, onHide, children }) => {
  const place = { workspaceId, projectId, id: item.id }
  const link = useChangeLink()
  const linked = items.filter(({ id }) => item.linked.includes(id))
  // A scratch goes as easily as it came, so nothing is linked to one.
  const others = items.filter(({ id, kind }) => id !== item.id && kind !== 'scratch' && !item.linked.includes(id))
  const change = (otherId: string, isLinked: boolean) => link.mutate({ ...place, otherId, isLinked })
  return (
    <section aria-label="Details" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Details</h2>
        <IconButton icon="minus" label="Hide details" onPress={onHide} />
      </header>
      <div className={styles.content}>
        <section>
          <div className={styles.head}>
            <h3 className={styles.heading}>Linked here</h3>
            {others.length > 0 && (
              <LinkPicker isSmall label="Link another item" items={others} onPick={(id) => change(id, true)} />
            )}
          </div>
          {linked.length > 0 ? (
            <LinkedItems label="Linked here" items={linked} onOpen={onOpen} onRemove={(id) => change(id, false)} />
          ) : (
            <p className={styles.none}>
              {others.length > 0
                ? 'Link what belongs to it, and it is one press away.'
                : 'There is nothing else here to link to yet.'}
            </p>
          )}
          {link.error && <Banner>{errorWords(link.error)}</Banner>}
        </section>
        {children}
      </div>
    </section>
  )
}
