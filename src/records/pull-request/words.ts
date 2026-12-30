import type { IconName } from '@components/controls'
import type { Check } from '@ipc/types/check'
import type { CheckState } from '@ipc/types/check-state'
import type { PullRequest } from '@ipc/types/pull-request'
import type { PullRequestRead } from '@ipc/types/pull-request-read'
import type { RemarkKind } from '@ipc/types/remark-kind'
import type { ReviewSpot } from '@ipc/types/review-spot'

/** Whether something is well, failed, waits for somebody, is under way, or none of these. It gives the colour. */
export type Tone = 'good' | 'bad' | 'waiting' | 'busy' | 'plain'

export interface Said {
  readonly tone: Tone
  readonly icon?: IconName
  readonly words: string
}

const good = (words: string): Said => ({ tone: 'good', icon: 'done', words })

const bad = (words: string): Said => ({ tone: 'bad', icon: 'failed', words })

const waiting = (words: string): Said => ({ tone: 'waiting', icon: 'warning', words })

const discussed = (words: string): Said => ({ tone: 'waiting', icon: 'comment', words })

const busy = (words: string): Said => ({ tone: 'busy', icon: 'clock', words })

export const checkWords: Record<CheckState, Said> = {
  passed: good('Passed'),
  failed: bad('Failed'),
  running: busy('Running'),
  skipped: { tone: 'plain', icon: 'minus', words: 'Skipped' }
}

const draft: Said = { tone: 'plain', icon: 'draft', words: 'Draft' }

/** What stands in the way of a pull request, the hardest first, or nothing. */
const inTheWay = (one: PullRequest): Said | undefined => {
  if (one.hasConflicts) {
    return waiting('Merge conflicts')
  }
  if (one.checks === 'failed') {
    return bad('Checks failed')
  }
  return one.decision === 'changesRequested' ? discussed('Changes requested') : undefined
}

/** The one thing about a pull request that a row has a sign for: what stands in its way first. */
export const rowWords = (one: PullRequest): Said => {
  const said = inTheWay(one)
  if (said) {
    return said
  }
  if (one.isDraft) {
    return draft
  }
  if (one.checks === 'running') {
    return busy('Checks running')
  }
  return one.decision === 'approved' ? good('Approved') : { tone: 'plain', icon: 'circle', words: 'Open' }
}

/** The same for one that a ticket is linked to, which can be merged by now. */
export const linkedWords = (one: PullRequest): Said => {
  if (one.state === 'merged') {
    return good('Merged')
  }
  if (one.state === 'closed') {
    return bad('Closed')
  }
  const said = rowWords(one)
  return said.words === 'Open' && one.checks === 'passed' ? good('Checks passed') : said
}

/** Who approved it, by their names. */
const approvedWords = (names: readonly string[]) =>
  good(names.length > 0 ? `Approved by ${new Intl.ListFormat('en-US').format(names)}` : 'Approved')

const conflictWords = (into: string, hasConflicts: boolean) =>
  hasConflicts ? waiting(`Merge conflicts with ${into}`) : good(`No merge conflicts with ${into}`)

/** All that a row knows of a pull request, for the pointer that rests on it. */
export const restWords = (one: PullRequest): Said[] => {
  const said: (Said | false | undefined)[] = [
    one.isDraft && draft,
    one.decision === 'changesRequested' && discussed('Changes requested'),
    (one.decision === 'approved' || one.approvedBy.length > 0) && approvedWords(one.approvedBy),
    one.checks === 'failed' && bad('Checks failed'),
    one.checks === 'running' && busy('Checks running'),
    one.checks === 'passed' && good('Checks passed'),
    one.hasConflicts && conflictWords(one.into, true)
  ]
  return said.filter((one) => one !== false && one !== undefined)
}

const count = (checks: readonly Check[], state: CheckState) => checks.filter((check) => check.state === state).length

/** What all checks come to, or nothing when there are none. */
export const checksWords = (checks: readonly Check[]): Said | undefined => {
  const all = checks.length
  if (all === 0) {
    return undefined
  }
  const failed = count(checks, 'failed')
  const running = count(checks, 'running')
  const passed = count(checks, 'passed')
  const noun = all === 1 ? 'check' : 'checks'
  if (failed > 0) {
    return bad(all === 1 ? '1 check failed' : `${failed} of ${all} checks failed`)
  }
  if (running > 0) {
    return busy(all === 1 ? '1 check is running' : `${running} of ${all} checks are running`)
  }
  if (passed === 0) {
    return { ...checkWords.skipped, words: `${all} ${noun} skipped` }
  }
  return good(`${passed} ${passed === 1 ? 'check' : 'checks'} passed`)
}

/** What its reviews come to, or that it was merged or closed. */
export const stateWords = (pull: PullRequestRead): Said[] => {
  if (pull.state === 'merged') {
    return [good('Merged')]
  }
  if (pull.state === 'closed') {
    return [bad('Closed without a merge')]
  }
  const said: (Said | false | undefined)[] = [
    pull.isDraft && draft,
    pull.decision === 'changesRequested' && discussed('Changes requested'),
    (pull.decision === 'approved' || pull.approvedBy.length > 0) && approvedWords(pull.approvedBy),
    pull.decision === 'reviewRequired' && busy('A review is required')
  ]
  return said.filter((one) => one !== false && one !== undefined)
}

/** Whether it can be merged as it is, or nothing once it is not open any more. */
export const mergeWords = ({ state, into, hasConflicts }: PullRequestRead): Said | undefined => {
  if (state !== 'open') {
    return undefined
  }
  return hasConflicts === null ? busy('GitHub is still looking for merge conflicts') : conflictWords(into, hasConflicts)
}

/** What somebody did, after their name. */
export const remarkWords: Record<RemarkKind, string> = {
  comment: 'commented',
  onFile: 'commented on',
  reviewed: 'reviewed',
  approved: 'approved',
  changesRequested: 'requested changes',
  dismissed: 'reviewed, which was dismissed'
}

/** The lines that a comment is about. */
export const linesWords = ({ side, from, to }: Pick<ReviewSpot, 'side' | 'from' | 'to'>): string => {
  const lines = from === to ? `line ${from}` : `lines ${from} to ${to}`
  return side === 'before' ? `${lines} before the change` : lines
}

/** What goes to GitHub beside the summary, when `older` of the comments are about an older commit. */
export const goesWords = (comments: number, older: number): string => {
  if (comments === 0) {
    return 'Everybody who can see the repository can read it there.'
  }
  const all = comments === 1 ? 'Your comment goes with it' : `Your ${comments} comments go with it`
  if (older === 0) {
    return `${all}, as one review.`
  }
  const some = comments === 1 ? 'It goes' : older === 1 ? '1 of them goes' : `${older} of them go`
  const are = older === 1 ? 'it is' : 'they are'
  return `${all}. ${some} as a review before it, because ${are} about an older commit.`
}

/** Which of the comments apps drafted, by the app of each. On GitHub nothing says so. */
export const draftedWords = (apps: readonly string[]): string => {
  const names = new Intl.ListFormat('en-US').format(new Set(apps))
  const some = apps.length === 1 ? '1 comment' : `${apps.length} comments`
  return `${names} drafted ${some}. On GitHub, everything is sent in your name.`
}

/** What somebody did who has some commits in it, after their name. */
export const addedWords = (count: number) => `added ${commitWords(count)}`

export const commitWords = (count: number) => (count === 1 ? '1 commit' : `${count} commits`)
