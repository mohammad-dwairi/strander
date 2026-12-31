import { type FC, type KeyboardEvent, type MouseEvent, type UIEvent, useMemo, useState } from 'react'
import { Input, ListBox, ListLayout, SearchField, Virtualizer } from 'react-aria-components'

import { ContextMenu, Icon, MenuItem } from '@components/controls'
import { asksForMenu } from '@components/keymap'
import { belowRow, ROW_HEIGHT, rowOf, treeStyles } from '@components/lists'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { Commit } from '@ipc/types/commit'
import { type HistoryView, useCommits, useSettled } from '@records/git'
import { GitError } from '../problem'
import { CommitRow } from './commit-row'
import { graphOf, inOrder } from './graph'
import styles from './history-panel.module.css'

/** How much is left below what is in sight when the next part is read, in pixels. */
const AHEAD = 1200

/** The most letters that are looked for. */
const LONGEST_FIND = 250

export interface CommitListProps {
  readonly codebase: CodebaseOfProject
  readonly view: HistoryView
  /** The branch that is checked out. */
  readonly current?: string | null
  readonly now: Date
  readonly onView: (view: HistoryView) => void
  /** Asks for a branch that starts at a commit. Nothing while Git is at work. */
  readonly onNewBranch?: (commit: Commit) => void
}

/** The commits of what is chosen, the newest first. More of them are read as the person scrolls. */
export const CommitList: FC<CommitListProps> = ({ codebase, view, current, now, onView, onNewBranch }) => {
  const find = useSettled(view.find.trim(), 250)
  const author = useSettled(view.author.trim(), 250)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number }>()
  const { data, error, isPending, ...list } = useCommits(codebase, view.branch ?? null, find || null, author || null)
  const commits = useMemo(() => {
    // One that came while the parts were read can stand in two of them.
    const all = new Map<string, Commit>()
    for (const part of data?.pages ?? []) {
      for (const commit of part.commits) {
        all.set(commit.id, commit)
      }
    }
    return [...all.values()]
  }, [data])
  // Among those that were found, what leads to what is not to be seen.
  const isWhole = !find && !author
  const rows = useMemo(() => {
    const listed = isWhole ? inOrder(commits) : commits
    const graph = isWhole ? graphOf(listed) : []
    // The words of every row begin at the same place.
    const width = Math.max(...graph.map(({ width }) => width))
    return listed.map((commit, at) => ({
      id: commit.id,
      commit,
      graph: isWhole ? { ...graph[at], width } : undefined
    }))
  }, [commits, isWhole])
  const openMenu = (id: string, at: { x: number; y: number }) => {
    onView({ ...view, commit: id })
    setMenu({ id, ...at })
  }
  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault()
    const row = rowOf(event.target)
    if (row) {
      openMenu(row.id, { x: event.clientX, y: event.clientY })
    }
  }
  const onKeyDownCapture = (event: KeyboardEvent) => {
    const row = asksForMenu(event) && rowOf(event.target)
    if (!row) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    openMenu(row.id, belowRow(row.element))
  }
  const chosen = menu && commits.find(({ id }) => id === menu.id)
  const onScroll = ({ target }: UIEvent) => {
    const { scrollHeight, scrollTop, clientHeight } = target as HTMLElement
    const isNear = scrollHeight - scrollTop - clientHeight < AHEAD
    if (isNear && list.hasNextPage && !list.isFetching) {
      void list.fetchNextPage()
    }
  }
  return (
    <section aria-label="Commits" className={styles.commits}>
      <div className={styles.top}>
        <SearchField
          aria-label="Find a commit"
          value={view.find}
          onChange={(find) => onView({ ...view, find })}
          maxLength={LONGEST_FIND}
          className={styles.search}
        >
          <Icon name="find" />
          <Input placeholder="Message or hash" className={styles.find} />
        </SearchField>
        <SearchField
          aria-label="Find an author"
          value={view.author}
          onChange={(author) => onView({ ...view, author })}
          maxLength={LONGEST_FIND}
          className={styles.search}
        >
          <Icon name="person" />
          <Input placeholder="Author" className={styles.find} />
        </SearchField>
      </div>
      {error ? (
        <div className={styles.problem}>
          <GitError error={error} actions={[{ name: 'Try again', onPress: () => void list.refetch() }]} />
        </div>
      ) : (
        <div
          data-commits
          className={styles.rows}
          onScrollCapture={onScroll}
          onContextMenu={onContextMenu}
          onKeyDownCapture={onKeyDownCapture}
        >
          <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
            <ListBox
              // Another list begins at its top.
              key={`${view.branch ?? ''} ${find} ${author}`}
              aria-label="Commits"
              items={rows}
              dependencies={[now, current]}
              className={treeStyles.list}
              selectionMode="single"
              selectionBehavior="replace"
              disallowEmptySelection
              selectedKeys={view.commit ? [view.commit] : []}
              onSelectionChange={(keys) => {
                const [key] = keys === 'all' ? [] : keys
                if (key !== undefined) {
                  onView({ ...view, commit: String(key) })
                }
              }}
              renderEmptyState={() =>
                !isPending && (
                  <p className={styles.note}>
                    {find
                      ? author
                        ? 'No commit of this author has this in its message or starts its hash with it.'
                        : 'No commit has this in its message, and no hash starts with it.'
                      : author
                        ? 'There is no commit of this author.'
                        : 'There are no commits yet.'}
                  </p>
                )
              }
            >
              {({ commit, graph }) => <CommitRow commit={commit} graph={graph} current={current} now={now} />}
            </ListBox>
          </Virtualizer>
        </div>
      )}
      {menu && chosen && (
        <ContextMenu label="Commit" at={menu} onClose={() => setMenu(undefined)}>
          <MenuItem
            icon={<Icon name="branch" />}
            name="New branch from here…"
            isDisabled={!onNewBranch}
            onAction={() => onNewBranch?.(chosen)}
          />
          <MenuItem
            icon={<Icon name="find" />}
            name={`Show commits by ${chosen.author}`}
            onAction={() => onView({ ...view, author: chosen.author.slice(0, LONGEST_FIND) })}
          />
        </ContextMenu>
      )}
    </section>
  )
}
