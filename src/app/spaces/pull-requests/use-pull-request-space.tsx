import { type ReactNode, useState } from 'react'
import { v7 as newId } from 'uuid'

import { StripeSwitch } from '@app/shell'
import type { Tab } from '@app/tabs'
import { Icon } from '@components/controls'
import type { PullRequestOffer } from '@features/git'
import {
  AfterPush,
  NewPullRequestPage,
  type PullRequestDraft,
  PullRequestPage,
  PullRequestPanel
} from '@features/github'
import { type OpenPull, ToursOfPull } from '@features/tours'
import type { Codebase } from '@ipc/types/codebase'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { GitState } from '@ipc/types/git-state'
import { codebaseName, type CodeFiles } from '@records/codebase'
import {
  codebaseOfPullTab,
  firstView,
  newPullRequestTabId,
  pullRequestTabAt,
  pullRequestTabId,
  type PullRequestView,
  useTitles
} from '@records/pull-request'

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
  /** Shows something else in a tab, which stays where it is. */
  readonly onTurn: (id: string, next: string) => void
  readonly onTerminal: () => void
  /** Shows a tour over the window. */
  readonly onTour: (id: string) => void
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
  onTurn,
  onTerminal,
  onTour,
  linkedTo
}: PullRequestSpaceProps) => {
  const branch = state?.branch ?? null
  /** What the person looks at in each pull request, by the id of its tab. */
  const [views, setViews] = useState<Readonly<Record<string, PullRequestView>>>({})
  /** What the person wrote for each branch of each codebase and did not create yet, also after they closed its tab. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, Readonly<Record<string, PullRequestDraft>>>>>({})
  const titles = useTitles(tabs.flatMap((id) => pullRequestTabAt(id) ?? []))
  /** The codebase of a tab, with the number of its pull request when it has one already. */
  const placeOf = (id?: string) => {
    const codebaseId = codebaseOfPullTab(id)
    const linked = codebaseId ? codebases?.find((one) => one.id === codebaseId) : undefined
    return linked && { codebase: linked, codebaseId: linked.id, number: pullRequestTabAt(id)?.number }
  }
  const open = projectId ? placeOf(openId) : undefined
  const closeOf = (codebaseId: string) => onClose(tabs.filter((id) => codebaseOfPullTab(id) === codebaseId))

  const at = projectId && codebase && { workspaceId, projectId, id: codebase.id }
  const isOn = at && codebase.pullRequestsOf !== null
  const isCreating = codebase !== undefined && openId === newPullRequestTabId(codebase.id)
  const openNumber = (codebaseId: string, number: number) => onOpen(pullRequestTabId({ codebaseId, number }))
  const openNew = (codebaseId: string) => onOpen(newPullRequestTabId(codebaseId))
  /** Opens a pull request, where the person left it or at a file of it, with a comment to write there. */
  const openAt: OpenPull = (codebaseId, number, at) => {
    const id = pullRequestTabId({ codebaseId, number })
    if (at) {
      const { path, comment } = at
      setViews((all) => {
        const { writing = [], ...view } = all[id] ?? firstView
        const own = comment ? [{ id: newId(), spot: comment, text: '' }] : []
        return { ...all, [id]: { ...view, part: 'files', path, writing: [...writing, ...own] } }
      })
    }
    onOpen(id)
  }
  /** Shows a pull request where the person wrote it, or where it is already. */
  const openInstead = (codebaseId: string, number: number) => {
    const [from, to] = [newPullRequestTabId(codebaseId), pullRequestTabId({ codebaseId, number })]
    if (tabs.includes(to)) {
      onClose([from])
      onOpen(to)
    } else {
      onTurn(from, to)
    }
  }

  const newPage = (codebase: CodebaseOfProject) => (
    <NewPullRequestPage
      key={newPullRequestTabId(codebase.id)}
      codebase={codebase}
      files={files}
      drafts={drafts[codebase.id] ?? {}}
      onDraft={(branch, draft) =>
        setDrafts((all) => ({ ...all, [codebase.id]: { ...all[codebase.id], [branch]: draft } }))
      }
      onOpen={(number) => openInstead(codebase.id, number)}
      onTerminal={onTerminal}
    />
  )
  const pageOf = (codebase: CodebaseOfProject, number: number) => {
    const id = pullRequestTabId({ codebaseId: codebase.id, number })
    return (
      <PullRequestPage
        key={id}
        codebase={codebase}
        number={number}
        view={views[id] ?? firstView}
        onView={(change) => setViews((all) => ({ ...all, [id]: change(all[id] ?? firstView) }))}
        onTerminal={onTerminal}
        linked={linkedTo(codebase.id, number)}
        tours={<ToursOfPull codebase={codebase} number={number} onOpen={onTour} />}
        now={now}
      />
    )
  }

  return {
    openAt,
    /** What the bar of Git offers, where the person turned pull requests on. */
    offer: isOn
      ? ({
          onCreate: () => openNew(at.id),
          afterPush: (title, pushedAt, onDismiss) =>
            !isCreating && (
              <AfterPush
                codebase={at}
                branch={branch}
                title={title}
                pushedAt={pushedAt}
                onCreate={() => openNew(at.id)}
                onOpen={(number) => openNumber(at.id, number)}
                onDismiss={onDismiss}
              />
            )
        } satisfies PullRequestOffer)
      : undefined,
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
          onCreate={() => openNew(codebase.id)}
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
          title: place.number ? [`#${place.number}`, titles.get(id)].filter(Boolean).join(' ') : 'New pull request'
        }
      )
    },

    /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
    viewOf: (id?: string) => {
      const open = projectId ? placeOf(id) : undefined
      if (!open || !projectId) {
        return { isOpen: false }
      }
      const { codebaseId, number } = open
      const place = { workspaceId, projectId, id: codebaseId }
      const name = codebaseName(open.codebase)
      return {
        /** Whether a pull request has the page, or a new one. */
        isOpen: true,
        /** The one that it is, once it is on GitHub. */
        open: number === undefined ? undefined : { codebaseId, number },
        /** The way to what is on screen, from the codebase. */
        way: [name, number === undefined ? 'New pull request' : `#${number}`],
        page: number === undefined ? newPage(place) : pageOf(place, number)
      }
    }
  }
}

export type PullRequestSpace = ReturnType<typeof usePullRequestSpace>
