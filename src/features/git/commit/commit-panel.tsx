import { type FC, useRef, useState } from 'react'

import { IconButton } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitChange } from '@ipc/types/git-change'
import type { GitState } from '@ipc/types/git-state'
import type { CodeFiles } from '@records/codebase'
import { type CommitDraft, emptyDraft, type GitTask, isChosen, useGitState, useGitTasks } from '@records/git'
import { GitBar, type PullRequestOffer } from '../bar'
import styles from '../git.module.css'
import { Rollback } from '../rollback'
import { ChangedFiles } from './changed-files'
import { groups, groupsOf } from './groups'
import { MessageForm } from './message-form'
import { NoChanges } from './no-changes'
import { Tools } from './tools'
import { useChosenRows } from './use-chosen-rows'
import { startWinding } from './wind-into'

export interface CommitPanelProps {
  readonly codebase: CodebaseOfProject
  readonly state: GitState
  readonly files: CodeFiles
  readonly draft: CommitDraft
  readonly onDraft: (draft: CommitDraft) => void
  /** The way of the file whose changes are on screen. */
  readonly openPath?: string
  readonly onOpen: (path: string) => void
  readonly pulls?: PullRequestOffer
  readonly onHide: () => void
}

const committingNow = (task?: GitTask) =>
  task?.do === 'commit' ? (task.isPushed ? 'commit and push' : 'commit') : undefined

/** What was changed in a codebase since its last commit, and what makes the next one of it. */
export const CommitPanel: FC<CommitPanelProps> = ({
  codebase,
  state,
  files,
  draft,
  onDraft,
  openPath,
  onOpen,
  pulls,
  onHide
}) => {
  // It asks again and again, also when nothing else on screen does.
  useGitState(codebase)
  const tasks = useGitTasks(codebase, files)
  const { changes, isHalfDone, isCut } = state
  const shown = groupsOf(changes)
  const rows = useChosenRows(changes, shown)
  const { toRollBack, toShow } = rows
  const panel = useRef<HTMLElement>(null)
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  /** What is about to be rolled back. */
  const [asked, setAsked] = useState<readonly GitChange[]>()

  const paths = changes.filter((change) => isChosen(draft, change)).map(({ path }) => path)
  const isBusy = tasks.current !== undefined
  const canRollBack = toRollBack.length > 0 && !isBusy && !isHalfDone
  const canCommit = paths.length > 0 && draft.message.trim() !== '' && !isHalfDone && !isBusy
  const commit = async (isPushed: boolean) => {
    if (!canCommit) {
      return
    }
    const { message } = draft
    const wind = panel.current && startWinding(panel.current, new Set(paths))
    if (await tasks.run({ do: 'commit', message, paths, isPushed })) {
      onDraft(emptyDraft)
      wind?.()
    }
  }
  return (
    <section ref={panel} aria-label="Commit" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Commit</h2>
        <IconButton icon="minus" label="Hide commit" onPress={onHide} />
      </header>
      <GitBar codebase={codebase} state={state} files={files} pulls={pulls} />
      {changes.length > 0 && (
        <Tools
          chosen={paths.length}
          count={changes.length}
          canRollBack={canRollBack}
          onRefresh={() => void tasks.refresh()}
          onRollBack={() => setAsked(toRollBack)}
          onShow={toShow && (() => onOpen(toShow.path))}
          onExpand={() => setClosed(new Set())}
          onCollapse={() => setClosed(new Set(groups.map(({ id }) => id)))}
        />
      )}
      {isHalfDone && (
        <p className={styles.note}>
          A merge or a rebase is in progress. Finish or abort it in the terminal or in your IDE first.
        </p>
      )}
      {changes.length === 0 ? (
        <NoChanges state={state} />
      ) : (
        <ChangedFiles
          changes={changes}
          shown={shown}
          rows={rows}
          closed={closed}
          onClosed={setClosed}
          draft={draft}
          onDraft={onDraft}
          openPath={openPath}
          onOpen={onOpen}
          canRollBack={canRollBack}
          onRollBack={setAsked}
        />
      )}
      {isCut && <p className={styles.note}>More than 5,000 files were changed. Not all of them are here.</p>}
      {/* What was typed stays in the draft for the next change. */}
      {changes.length > 0 && (
        <MessageForm
          message={draft.message}
          onMessage={(message) => onDraft({ ...draft, message })}
          canCommit={canCommit}
          committing={committingNow(tasks.current)}
          onCommit={(isPushed) => void commit(isPushed)}
        />
      )}
      {asked && <Rollback changes={asked} tasks={tasks} onClose={() => setAsked(undefined)} />}
    </section>
  )
}
