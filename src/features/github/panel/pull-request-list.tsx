import type { FC } from 'react'
import { Collection, Header, ListBox, ListBoxSection, ListLayout, Virtualizer } from 'react-aria-components'

import { treeStyles } from '@components/lists'
import type { PullRequest } from '@ipc/types/pull-request'
import type { PullRequests } from '@ipc/types/pull-requests'
import { Row } from './row'
import styles from './rows.module.css'

const ROW_HEIGHT = 48

const HEADING_HEIGHT = 28

export interface PullRequestListProps {
  readonly list: PullRequests
  readonly openNumber?: number
  readonly onOpen: (number: number) => void
  readonly now: Date
}

/** The open pull requests, those that wait for the person first. */
export const PullRequestList: FC<PullRequestListProps> = ({
  list: { waiting, own, others },
  openNumber,
  onOpen,
  now
}) => {
  const groups = [
    { id: 'waiting', title: 'Waiting for your review', rows: waiting },
    { id: 'own', title: 'Yours', rows: own },
    { id: 'others', title: 'Others', rows: others }
  ].filter(({ rows }) => rows.length > 0)
  return (
    <div className={styles.rows}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT, headingSize: HEADING_HEIGHT }}>
        <ListBox
          aria-label="Open pull requests"
          items={groups}
          className={treeStyles.list}
          // The arrow keys only go along, because each one that opens is asked of GitHub.
          selectionMode="single"
          selectionBehavior="toggle"
          disallowEmptySelection
          selectedKeys={openNumber === undefined ? [] : [openNumber]}
          onSelectionChange={(keys) => {
            const [key] = keys === 'all' ? [] : keys
            if (key !== undefined) {
              onOpen(Number(key))
            }
          }}
        >
          {({ id, title, rows }) => (
            <ListBoxSection id={id}>
              <Header className={styles.group}>
                {title}
                <span className={styles.count}>{rows.length}</span>
              </Header>
              <Collection items={rows.map((one) => ({ ...one, id: one.number }))}>
                {(one: PullRequest) => <Row one={one} now={now} />}
              </Collection>
            </ListBoxSection>
          )}
        </ListBox>
      </Virtualizer>
    </div>
  )
}
