/** A part of a plan with its days, which are counted from 1970 and are those of a calendar, without a time zone. */
export interface Phase {
  readonly name: string
  readonly from: number
  readonly to: number
  /** What it leads to in Strander, whose work says how far it is. */
  readonly href?: string
}

/** How far the work of a phase is, as a tracker has it. */
export interface Progress {
  /** What it is called in short, such as "PAY-12". */
  readonly name: string
  readonly done: number
  readonly count: number
}

const DAY = 864e5

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')

/** The day that a cell names, such as "2027-01-12" or "12 January 2027". */
export const dayIn = (text: string): number | undefined => {
  const words = text.trim()
  const [, year, month, day] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(words) ?? []
  if (year) {
    return dayOf(+year, +month, +day)
  }
  const [, date, name, inYear] = /^(\d{1,2})\.? ([a-z]{3,9})\.?,? (\d{4})$/i.exec(words) ?? []
  if (!date) {
    return undefined
  }
  const at = MONTHS.indexOf(name.slice(0, 3).toLowerCase())
  return at < 0 ? undefined : dayOf(+inYear, at + 1, +date)
}

/** Nothing for a day that no calendar has, such as the 31st of June. */
const dayOf = (year: number, month: number, date: number) => {
  const day = new Date(Date.UTC(year, month - 1, date))
  return day.getUTCMonth() === month - 1 && day.getUTCDate() === date ? day.getTime() / DAY : undefined
}

/** The day that a clock shows where it is. */
export const dayOfClock = (now: Date) => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY

export const isoDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)

const inShort = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC'
})

const months = new Intl.DateTimeFormat('en-GB', {
  month: 'long',
  timeZone: 'UTC'
})

export const dayWords = (day: number) => inShort.format(day * DAY)

/** Ten years, so that no typing error draws a thousand months. */
const MOST_DAYS = 3660

/** The phases that a table has, a name, a first and a last day and what to do in each row, or nothing when it says something else. */
export const readPhases = (
  [head = [], ...rows]: readonly (readonly string[])[],
  hrefs: readonly (string | undefined)[]
): readonly Phase[] | undefined => {
  if (head.length < 3 || rows.length === 0) {
    return undefined
  }
  const phases: Phase[] = []
  // A row of Markdown can have fewer cells than its head.
  for (const [at, [name = '', first = '', last = '']] of rows.entries()) {
    const [from, to] = [dayIn(first), dayIn(last)]
    if (from === undefined || to === undefined || to < from) {
      return undefined
    }
    phases.push({ name, from, to, href: hrefs[at] })
  }
  const { first, end } = spanOf(phases)
  return end - first <= MOST_DAYS ? phases : undefined
}

/** The first day of all, and the one after the last. */
export const spanOf = (phases: readonly Phase[]) => ({
  first: Math.min(...phases.map(({ from }) => from)),
  end: Math.max(...phases.map(({ to }) => to)) + 1
})

/** The names above the days: the month at the start, and each one that begins later, as many as there is room for. */
export const monthsIn = (first: number, end: number) => {
  const starts: number[] = []
  for (let day = first; day < end; day += 1) {
    if (new Date(day * DAY).getUTCDate() === 1) {
      starts.push(day)
    }
  }
  const every = Math.ceil(starts.length / 6)
  const marks = starts.filter((_, at) => at % every === 0)
  // The month that is under way at the start gets its name when that does not run into the next one.
  if ((marks[0] ?? end) - first >= (end - first) / 7) {
    marks.unshift(first)
  }
  return marks.map((day) => ({ day, name: months.format(day * DAY) }))
}

export type PhaseState = 'done' | 'late' | 'now' | 'next' | 'none'

/** What a phase has come to by a day. Without work to look at, its days alone say nothing about that. */
export const stateOf = (
  { from, to }: Phase,
  today: number,
  progress?: Progress
): { readonly state: PhaseState; readonly says: string } => {
  if (progress && progress.count > 0 && progress.done === progress.count) {
    return { state: 'done', says: 'Done' }
  }
  if (today < from) {
    return { state: 'next', says: `Starts ${dayWords(from)}` }
  }
  if (!progress) {
    return { state: 'none', says: `${dayWords(from)} to ${dayWords(to)}` }
  }
  if (today <= to) {
    return { state: 'now', says: 'Under way' }
  }
  const days = today - to
  return { state: 'late', says: `${days} ${days === 1 ? 'day' : 'days'} late` }
}
