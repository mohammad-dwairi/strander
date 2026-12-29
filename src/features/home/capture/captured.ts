/** What is typed and not kept yet. */
export interface Captured {
  readonly text: string
  /** The day to be reminded on, or nothing for a scratch. */
  readonly day?: string
  /** The time of that day, or none. */
  readonly time?: string | null
}

export const nothingCaptured: Captured = { text: '' }
