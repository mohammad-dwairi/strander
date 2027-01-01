import { listedAt, ListedIcon, listWords } from '@app/contents'
import type { AgentSpace, LinkedFolderSpace, PullRequestSpace, QuestionSpace, TrackerSpace } from '@app/spaces'
import type { Tab } from '@app/tabs'
import { codebaseName, type CodeTab, codeTabAt, codeTitle, FileIcon, nameOf } from '@records/codebase'
import { namesColour, shortHash } from '@records/git'
import { KindIcon } from '@records/item'
import type { OpenCode, OpenRecords } from '../state'

/** What a tab of a file shows of it, beside the file as it is. */
const partOf = ({ isChanges, commit, worktree }: CodeTab) => {
  if (isChanges) {
    return ', changes'
  }
  if (commit) {
    return `, ${shortHash(commit)}`
  }
  return worktree ? `, ${worktree.name}` : undefined
}

/** The tab of a file of a codebase, once that is known. */
const codeTabOf = (id: string, file: CodeTab, tabs: readonly string[], code: OpenCode): Tab | undefined => {
  const { codebases, codebase, codebaseOf, colours, ignored } = code
  const its = codebaseOf(id)
  if (!its) {
    return undefined
  }
  const others = tabs.flatMap((id) => {
    const other = codeTabAt(id)
    return other?.codebaseId === file.codebaseId ? other.path : []
  })
  return {
    id,
    icon: <FileIcon name={nameOf(file.path)} />,
    title: codeTitle(file.path, others),
    part: partOf(file),
    // With one codebase there is nothing to tell apart.
    of: codebases.data!.length > 1 ? codebaseName(its) : undefined,
    change:
      file.codebaseId === codebase?.id && !file.commit && !file.worktree
        ? namesColour(colours, ignored, file.path)
        : undefined,
    // What a commit or a worktree has of a file is no file of this folder.
    path: file.commit || file.worktree ? undefined : { full: `${its.folder}/${file.path}`, short: file.path }
  }
}

export interface TabOptions {
  /** The ids of all that has a tab. */
  readonly tabs: readonly string[]
  readonly records: OpenRecords
  readonly code: OpenCode
  readonly trackers: TrackerSpace
  readonly questions: QuestionSpace
  readonly pulls: PullRequestSpace
  readonly folders: LinkedFolderSpace
  readonly agents: AgentSpace
}

/** The tab with that id, as far as it is known by now. */
export const tabOf = (
  id: string,
  { tabs, records, code, trackers, questions, pulls, folders, agents }: TabOptions
): Tab | undefined => {
  const known = trackers.tab(id) ?? questions.tab(id) ?? pulls.tab(id) ?? folders.tab(id) ?? agents.tab(id)
  if (known) {
    return known
  }
  const what = listedAt(id)
  if (what) {
    return { id, icon: <ListedIcon what={what} />, title: listWords(what).many }
  }
  const file = codeTabAt(id)
  if (file) {
    return codeTabOf(id, file, tabs, code)
  }
  const open = records.itemList.find((other) => other.id === id)
  return (
    open && {
      id,
      icon: <KindIcon kind={open.kind} />,
      title: open.title,
      canPresent: open.kind === 'document' || open.kind === 'tour'
    }
  )
}
