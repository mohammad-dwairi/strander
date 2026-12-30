import { useTicketRows } from '@features/trackers'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { NewPullRequest } from '@ipc/types/new-pull-request'
import { useCreatePullRequest, usePullRequestStart } from '@records/pull-request'
import { useLinkPullRequest } from '@records/tracker'
import type { PullRequestDraft } from './draft'

const sentAs = (sent?: NewPullRequest) => (sent?.isDraft ? ('draft' as const) : ('ready' as const))

/** A pull request that is not there yet: what Strander proposes, with what the person changed of it. */
export const useNewPullRequest = (
  codebase: CodebaseOfProject,
  branch: string | null,
  draft: PullRequestDraft,
  onDraft: (draft: PullRequestDraft) => void
) => {
  const start = usePullRequestStart(codebase, branch, draft.into)
  const create = useCreatePullRequest(codebase)
  const { link } = useLinkPullRequest(codebase)
  const is = start.data
  const said = is?.is === 'ready' ? is : undefined
  const proposed = said ?? { title: '', text: '' }
  const title = draft.title ?? proposed.title
  const text = draft.text ?? proposed.text
  const tickets = useTicketRows(codebase, [branch ?? '', title, text])
  const ticket = draft.ticket === undefined ? tickets.named : (draft.ticket ?? undefined)
  const change = (change: PullRequestDraft) => onDraft({ ...draft, ...change })

  /** Creates it, links it to its item, and gives its number. */
  const submit = async (isDraft: boolean) => {
    if (!said) {
      return undefined
    }
    const { number } = await create.mutateAsync({
      branch: said.branch,
      into: said.into,
      title: title.trim(),
      text: text.trim(),
      isDraft
    })
    // It is not proposed again.
    onDraft({})
    if (ticket) {
      await link.mutateAsync({ ...ticket, number })
    }
    return number
  }

  return {
    start,
    said,
    title,
    text,
    tickets,
    ticket,
    change,
    submit,
    /** The number that it got, once it is there. */
    made: create.data?.number,
    /** What is on its way: a draft, or one that is ready. */
    sending: create.isPending || link.isPending ? sentAs(create.variables) : undefined,
    // Once it is there, nothing is left of the doubt.
    error: is?.is === 'open' ? null : create.error,
    linkError: link.error
  }
}
