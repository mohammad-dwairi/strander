/** A time as somebody types it, and what it says: "09:30", null when nothing is typed, or nothing when it is no time. */
export interface TypedTime {
  readonly text: string
  readonly time: string | null | undefined
}

const PATTERN = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?m\.?)?$/i

/** Reads a time in the ways that people write one: "9", "9:30", "0930", "14.30" and "2 pm". */
export const typedTime = (text = ''): TypedTime => {
  const typed = { text }
  const line = typed.text.trim()
  if (!line) {
    return { ...typed, time: null }
  }
  const [, hours, minutes = '0', half] = PATTERN.exec(line) ?? []
  const minute = Number(minutes)
  let hour = Number(hours)
  if (half) {
    if (hour < 1 || hour > 12) {
      return { ...typed, time: undefined }
    }
    hour = (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0)
  }
  // What did not match gives no number.
  if (!(hour < 24 && minute < 60)) {
    return { ...typed, time: undefined }
  }
  const two = (part: number) => String(part).padStart(2, '0')
  return { ...typed, time: `${two(hour)}:${two(minute)}` }
}
