import { type ReactNode, useState } from 'react'

import { StripeSwitch } from '@app/shell'
import type { Tab } from '@app/tabs'
import { Icon } from '@components/controls'
import type { PullRequestOffer } from '@features/git'
import {
  AfterPush,
  CreatePullRequest,
  type PullRequestDraft,
  PullRequestPage,
  PullRequestPanel
} from '@features/github'
import type { Codebase } from '@ipc/types/codebase'
import type { GitState } from '@ipc/types/git-state'
import { codebaseName, type CodeFiles } from '@records/codebase'
import { firstView, pullRequestTabAt, pullRequestTabId, type PullRequestView, useTitles } from '@records/pull-request'

export interface PullRequestSpaceProps {
  readonly workspaceId: string
  readonly projectId?: string
  readonly codebases?: readonly Codebase[]
  /** The one that is open in the project, when it has Git. */
  readonly codebase?: Codebase
  /** What is checked out there. */
  readonly state?: GitState | null
  readonly files: CodeFiles
  readonly now: Date
  readonly tabs: readonly string[]
  /** The id of the tab on screen, in the side in use. */
  readonly openId?: string
  readonly onOpen: (id: string) => void
  readonly onClose: (ids: string[]) => void
  readonly onTerminal: () => void
  /** The items of trackers that a pull request is linked to. */
  readonly linkedTo: (codebaseId: string, number: number) => ReactNode
}

/** What each part of the window shows of the pull requests of a project. */
export const usePullRequestSpace = ({
  workspaceId,
  projectId,
  codebases,
  codebase,
  state,
  files,
  now,
  tabs,
  openId,
  onOpen,
  onClose,
  onTerminal,
  linkedTo
}: PullRequestSpaceProps) => {
  const branch = state?.branch ?? null
  /** What the person looks at in each pull request, by the id of its tab. */
  const [views, setViews] = useState<Readonly<Record<string, PullRequestView>>>({})
  /** What the person wrote for each branch and did not create yet, also when they looked at something else meanwhile. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, PullRequestDraft>>>({})
  /** The codebase whose branch they create one of. */
  const [creating, setCreating] = useState<string>()
  const titles = useTitles(tabs.flatMap((id) => pullRequestTabAt(id) ?? []))
  const placeOf = (id?: string) => {
    const place = pullRequestTabAt(id)
    const linked = codebases?.find((one) => one.id === place?.codebaseId)
    return place && linked && { ...place, codebase: linked }
  }
  const open = projectId ? placeOf(openId) : undefined
  const closeOf = (codebaseId: string) => onClose(tabs.filter((id) => pullRequestTabAt(id)?.codebaseId === codebaseId))

  const at = projectId && codebase && { workspaceId, projectId, id: codebase.id }
  const isOn = at && codebase.pullRequestsOf !== null
  const isCreating = Boolean(isOn) && creating === codebase?.id
  const draftId = `${codebase?.id} ${branch}`
  const openNumber = (codebaseId: string, number: number) => onOpen(pullRequestTabId({ codebaseId, number }))

  return {
    /** What the bar of Git offers, where the person turned pull requests on. */
    offer: isOn
      ? ({
          onCreate: () => setCreating(at.id),
          afterPush: (title, pushedAt, onDismiss) =>
            !isCreating && (
              <AfterPush
                codebase={at}
                branch={branch}
                title={title}
                pushedAt={pushedAt}
                onCreate={() => setCreating(at.id)}
                onOpen={(number) => openNumber(at.id, number)}
                onDismiss={onDismiss}
              />
            )
        } satisfies PullRequestOffer)
      : undefined,
    isCovered: isCreating,
    dialogs: at && isCreating && (
      <CreatePullRequest
        codebase={at}
        branch={branch}
        files={files}
        draft={drafts[draftId] ?? {}}
        onDraft={(draft) => setDrafts((all) => ({ ...all, [draftId]: draft }))}
        onOpen={(number) => {
          setCreating(undefined)
          openNumber(at.id, number)
        }}
        onTerminal={onTerminal}
        onClose={() => setCreating(undefined)}
      />
    ),

    /** The switch of the panel, for the strip at the left. */
    button: (isShown: boolean, onPress: () => void) =>
      codebase && <StripeSwitch name="Pull requests" icon="pull-request" isOn={isShown} onPress={onPress} />,

    panel: (onHide: () => void) =>
      at &&
      state && (
        <PullRequestPanel
          key={codebase.id}
          codebase={at}
          name={codebaseName(codebase)}
          allowed={codebase.pullRequestsOf}
          checkedOut={{ state, files, isWriting: isCreating }}
          openNumber={open?.codebaseId === codebase.id ? open.number : undefined}
          onOpen={(number) => openNumber(codebase.id, number)}
          onTurnedOff={() => closeOf(codebase.id)}
          onCreate={() => setCreating(codebase.id)}
          onTerminal={onTerminal}
          now={now}
          onHide={onHide}
        />
      ),

    /** The tab with that id, or nothing for a tab of anything else, or of a codebase that is not linked any more. */
    tab: (id: string): Tab | undefined => {
      const place = placeOf(id)
      return (
        place && {
          id,
          icon: <Icon name="pull-request" />,
          title: [`#${place.number}`, titles.get(id)].filter(Boolean).join(' ')
        }
      )
    },

    closeOf,

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf: (id?: string) => {
      const open = projectId ? placeOf(id) : undefined
      return {
        /** The one that it is. */
        open: open && { codebaseId: open.codebaseId, number: open.number },

        /** Whether a pull request has the page. */
        isOpen: open !== undefined,
        /** The way to what is on screen, from the codebase. */
        way: open && [codebaseName(open.codebase), `#${open.number}`],
        page: open && projectId && id && (
          <PullRequestPage
            key={id}
            codebase={{ workspaceId, projectId, id: open.codebaseId }}
            number={open.number}
            view={views[id] ?? firstView}
            onView={(view) => setViews((all) => ({ ...all, [id]: view }))}
            onTerminal={onTerminal}
            linked={linkedTo(open.codebaseId, open.number)}
            now={now}
          />
        )
      }
    }
  }
}

export type PullRequestSpace = ReturnType<typeof usePullRequestSpace>
