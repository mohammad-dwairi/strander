/** A time as somebody types it, and what it says: "09:30", null when nothing is typed, or nothing when it is no time. */
export interface TypedTime {
  readonly text: string
  readonly time: string | null | undefined
}

const PATTERN = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?m\.?)?$/i

/** What a line says: a time, null for an empty one, or nothing when it is no time. */
const timeOf = (line: string) => {
  if (!line) {
    return null
  }
  const [, hours, minutes = '0', half] = PATTERN.exec(line) ?? []
  const minute = Number(minutes)
  let hour = Number(hours)
  if (half) {
    if (hour < 1 || hour > 12) {
      return undefined
    }
    hour = (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0)
  }
  // What did not match gives no number.
  if (!(hour < 24 && minute < 60)) {
    return undefined
  }
  const two = (part: number) => String(part).padStart(2, '0')
  return `${two(hour)}:${two(minute)}`
}

/** Reads a time in the ways that people write one: "9", "9:30", "0930", "14.30" and "2 pm". */
export const typedTime = (text = ''): TypedTime => ({ text, time: timeOf(text.trim()) })
