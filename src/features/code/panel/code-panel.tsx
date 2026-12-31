import { type FC, useState } from 'react'

import { Banner } from '@components/controls'
import { Panel } from '@components/panel'
import { GitBar, GitError, type PullRequestOffer } from '@features/git'
import type { Codebase } from '@ipc/types/codebase'
import type { CommandError } from '@ipc/types/command-error'
import { codebaseName, type CodeFiles } from '@records/codebase'
import { coloursOf, useGitState } from '@records/git'
import { errorWords } from '@records/words'
import type { CodeTarget, NewCodePlace } from '../dialogs'
import { CodeActions } from './code-actions'
import styles from './code-panel.module.css'
import { CodebaseMenu } from './codebase-menu'
import { NoCodebase } from './no-codebase'
import { Files, NONE } from './tree'

export interface CodePanelProps {
  readonly workspaceId: string
  readonly projectId: string
  /** Nothing until they are read. */
  readonly codebases?: readonly Codebase[]
  readonly error: CommandError | null
  readonly onRetry: () => void
  /** The one that is open. */
  readonly codebase?: Codebase
  readonly onCodebase: (id: string) => void
  /** Opens one in another window too. */
  readonly onOpenWindow: (id: string) => void
  /** The way of the file on screen, when it is of this codebase. */
  readonly openPath?: string
  readonly onOpen: (path: string) => void
  /** Asks for the name of a new file or folder. */
  readonly onCreate: (place: NewCodePlace) => void
  /** Asks for another name. */
  readonly onRename: (target: CodeTarget) => void
  /** Asks before files and folders go to the Trash. */
  readonly onDelete: (targets: readonly CodeTarget[]) => void
  /** The folder that was created last, or what got its name last, which comes into sight and is selected. */
  readonly newEntry?: { readonly path: string }
  /** Whether the person is asked about a row, over the window. */
  readonly isAsking: boolean
  /** The ways of the folders that are open in each codebase. */
  readonly openFolders: Readonly<Record<string, ReadonlySet<string>>>
  readonly onOpenFolders: (codebaseId: string, change: (open: ReadonlySet<string>) => ReadonlySet<string>) => void
  readonly onLink: () => void
  readonly onUnlink: (codebase: Codebase) => void
  readonly files: CodeFiles
  /** Shows what was changed since the last commit. */
  readonly onCommit: () => void
  /** Opens the search for a text. */
  readonly onFind: () => void
  readonly pulls?: PullRequestOffer
  readonly onHide: () => void
}

/** The codebases of a project, one at a time, and the files of the open one. */
export const CodePanel: FC<CodePanelProps> = ({
  workspaceId,
  projectId,
  codebases,
  error,
  onRetry,
  codebase,
  onCodebase,
  onOpenWindow,
  openPath,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  newEntry,
  isAsking,
  openFolders,
  onOpenFolders,
  onLink,
  onUnlink,
  files,
  onCommit,
  onFind,
  pulls,
  onHide
}) => {
  /** Counts how often the person asked for the open file. */
  const [asked, setAsked] = useState(0)
  const place = codebase && { workspaceId, projectId, id: codebase.id }
  const git = useGitState(place)
  const ofOne = codebase && {
    title: (
      <CodebaseMenu
        codebase={codebase}
        codebases={codebases}
        onCodebase={onCodebase}
        onOpenWindow={onOpenWindow}
        onLink={onLink}
        onUnlink={onUnlink}
      />
    ),
    actions: (
      <CodeActions
        onCreate={onCreate}
        onFind={onFind}
        openPath={openPath}
        onShowOpen={() => setAsked(asked + 1)}
        onCollapse={() => onOpenFolders(codebase.id, () => NONE)}
      />
    )
  }
  return (
    <Panel
      label="Code"
      side="left"
      property="--width-contents"
      {...ofOne}
      hide={{ label: 'Hide code', onPress: onHide }}
    >
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
        </div>
      )}
      {codebases?.length === 0 && <NoCodebase onLink={onLink} />}
      {place && git.data && (
        <GitBar
          key={`git-${place.id}`}
          codebase={place}
          state={git.data}
          files={files}
          onCommit={onCommit}
          pulls={pulls}
        />
      )}
      {git.error && error === null && (
        <div className={styles.problem}>
          <GitError error={git.error} />
        </div>
      )}
      {codebase && place && (
        <Files
          key={codebase.id}
          codebase={place}
          colours={coloursOf(git.data?.changes)}
          ignored={git.data?.ignored}
          name={codebaseName(codebase)}
          openPath={openPath}
          onOpen={onOpen}
          onCreate={onCreate}
          onRename={onRename}
          onDelete={onDelete}
          newEntry={newEntry}
          isAsking={isAsking}
          open={openFolders[codebase.id] ?? NONE}
          onOpenFolders={(change) => onOpenFolders(codebase.id, change)}
          asked={asked}
        />
      )}
    </Panel>
  )
}
